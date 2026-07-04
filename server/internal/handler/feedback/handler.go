package feedback

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"strings"

	domain "openfeedback/internal/feedback"
	"openfeedback/internal/httputil"
	"openfeedback/internal/sink"
	appstore "openfeedback/internal/store"
)

const (
	maxTitleLen        = 255
	maxUserFieldLen    = 255
	maxDescriptionLen  = 10000
	maxScreenshotMB    = 10
	maxScreenshotSz    = maxScreenshotMB * 1024 * 1024
	maxScreenshotCount = 10
	// Request body is bounded to the worst-case screenshot payload plus a small
	// margin for form fields and multipart framing, rather than a flat large cap.
	maxRequestBodySz = maxScreenshotCount*maxScreenshotSz + 4<<20
	parseMemoryLimit = 32 << 20
)

var allowedMIME = map[string]struct{}{
	"image/png":  {},
	"image/jpeg": {},
	"image/gif":  {},
	"image/webp": {},
}

// Handler serves POST /v1/feedback. It depends on the consumer-side Sink and
// BlobStore interfaces, never on concrete implementations.
type Handler struct {
	sink         sink.Sink
	store        appstore.BlobStore
	projectStore appstore.ProjectStore
}

func NewHandler(s sink.Sink, st appstore.BlobStore, ps appstore.ProjectStore) *Handler {
	return &Handler{sink: s, store: st, projectStore: ps}
}

type response struct {
	ID          string   `json:"id"`
	Screenshots []string `json:"screenshots"`
}

func (h *Handler) Submit(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxRequestBodySz)

	if err := r.ParseMultipartForm(parseMemoryLimit); err != nil {
		httputil.WriteError(w, http.StatusRequestEntityTooLarge, "request body too large or malformed multipart form")
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			if err := r.MultipartForm.RemoveAll(); err != nil {
				slog.Default().Warn("failed to clean multipart form", slog.String("error", err.Error()))
			}
		}
	}()

	ctx := r.Context()
	// Accept project ID from the path (/v1/projects/{id}/feedback) or form body.
	projectID := r.PathValue("id")
	if projectID == "" {
		projectID = strings.TrimSpace(r.FormValue("project_id"))
	}

	// Resolve which sink to use: per-project webhook (new) or the global sink (legacy).
	activeSink := h.sink
	if projectID != "" {
		proj, err := h.projectStore.GetProject(ctx, projectID)
		if errors.Is(err, appstore.ErrProjectNotFound) {
			httputil.WriteError(w, http.StatusNotFound, "project not found")
			return
		}
		if err != nil {
			slog.Default().Error("failed to look up project", slog.String("project_id", projectID), slog.String("error", err.Error()))
			httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
			return
		}
		activeSink = sink.NewWebhookSink(proj.WebhookURL)
	}

	// Parse dynamic form_data (optional — present when project has a FormSchema).
	var formData map[string]any
	if raw := r.FormValue("form_data"); strings.TrimSpace(raw) != "" {
		if err := json.Unmarshal([]byte(raw), &formData); err != nil {
			httputil.WriteError(w, http.StatusUnprocessableEntity, "invalid form_data JSON")
			return
		}
	}

	// Validate title + description (required in legacy mode; optional when form_data is present).
	title := strings.TrimSpace(r.FormValue("title"))
	description := r.FormValue("description")
	if formData == nil {
		if title == "" || len(title) > maxTitleLen {
			httputil.WriteError(w, http.StatusUnprocessableEntity, "title is required and must be 1-255 characters")
			return
		}
		if strings.TrimSpace(description) == "" {
			httputil.WriteError(w, http.StatusUnprocessableEntity, "description is required")
			return
		}
		if len(description) > maxDescriptionLen {
			httputil.WriteError(w, http.StatusUnprocessableEntity, "description exceeds 10000 characters")
			return
		}
	}

	userName := r.FormValue("user_name")
	if len(userName) > maxUserFieldLen {
		httputil.WriteError(w, http.StatusUnprocessableEntity, "user_name exceeds 255 characters")
		return
	}
	userEmail := r.FormValue("user_email")
	if len(userEmail) > maxUserFieldLen {
		httputil.WriteError(w, http.StatusUnprocessableEntity, "user_email exceeds 255 characters")
		return
	}

	var env domain.Environment
	if raw := r.FormValue("environment"); strings.TrimSpace(raw) != "" {
		if err := json.NewDecoder(strings.NewReader(raw)).Decode(&env); err != nil {
			httputil.WriteError(w, http.StatusUnprocessableEntity, "invalid environment payload: "+err.Error())
			return
		}
	}

	headers := r.MultipartForm.File["screenshots"]
	screenshots, err := readScreenshots(headers)
	if err != nil {
		var ve *validationError
		if errors.As(err, &ve) {
			httputil.WriteError(w, ve.status, ve.msg)
			return
		}
		slog.Default().Error("failed to read screenshots", slog.String("error", err.Error()))
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}

	urls := make([]string, 0, len(screenshots))
	for i := range screenshots {
		url, err := h.store.Save(ctx, screenshots[i].Filename, screenshots[i].ContentType, screenshots[i].Data)
		if err != nil {
			slog.Default().Error("failed to store screenshot",
				slog.String("filename", screenshots[i].Filename),
				slog.String("error", err.Error()))
			httputil.WriteError(w, http.StatusInternalServerError, "failed to store screenshot")
			return
		}
		screenshots[i].URL = url
		urls = append(urls, url)
	}

	id, err := newID()
	if err != nil {
		slog.Default().Error("failed to generate feedback id", slog.String("error", err.Error()))
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}

	fb := sink.Feedback{
		ID:          id,
		Title:       title,
		Description: strings.TrimSpace(description),
		FormData:    formData,
		UserName:    userName,
		UserEmail:   userEmail,
		Environment: env,
		Screenshots: screenshots,
	}

	if err := activeSink.Send(ctx, fb); err != nil {
		// Delivery failure is non-fatal: log and continue so the widget still
		// shows a success to the user. The feedback ID is returned for tracing.
		slog.Default().Error("failed to deliver feedback to sink",
			slog.String("id", id),
			slog.String("error", err.Error()))
	}

	if projectID != "" {
		if err := h.projectStore.IncrementFeedbackCount(ctx, projectID); err != nil {
			slog.Default().Warn("failed to increment feedback count",
				slog.String("project_id", projectID),
				slog.String("error", err.Error()))
		}
	}

	httputil.WriteJSON(w, http.StatusOK, response{ID: id, Screenshots: urls})
}

type validationError struct {
	status int
	msg    string
}

func (e *validationError) Error() string { return e.msg }

func readScreenshots(headers []*multipart.FileHeader) ([]sink.Screenshot, error) {
	if len(headers) == 0 {
		return nil, nil
	}
	if len(headers) > maxScreenshotCount {
		return nil, &validationError{
			status: http.StatusUnprocessableEntity,
			msg:    fmt.Sprintf("too many screenshots: %d (max %d)", len(headers), maxScreenshotCount),
		}
	}
	out := make([]sink.Screenshot, 0, len(headers))
	for _, fh := range headers {
		ct := fh.Header.Get("Content-Type")
		if _, ok := allowedMIME[ct]; !ok {
			return nil, &validationError{
				status: http.StatusUnsupportedMediaType,
				msg:    fmt.Sprintf("screenshot %q has unsupported MIME type %q", fh.Filename, ct),
			}
		}
		if fh.Size > maxScreenshotSz {
			return nil, &validationError{
				status: http.StatusRequestEntityTooLarge,
				msg:    fmt.Sprintf("screenshot %q exceeds %d MB", fh.Filename, maxScreenshotMB),
			}
		}
		f, err := fh.Open()
		if err != nil {
			return nil, fmt.Errorf("open screenshot %q: %w", fh.Filename, err)
		}
		data, err := io.ReadAll(io.LimitReader(f, maxScreenshotSz+1))
		closeErr := f.Close()
		if err != nil {
			return nil, fmt.Errorf("read screenshot %q: %w", fh.Filename, err)
		}
		if closeErr != nil {
			return nil, fmt.Errorf("close screenshot %q: %w", fh.Filename, closeErr)
		}
		if int64(len(data)) > maxScreenshotSz {
			return nil, &validationError{
				status: http.StatusRequestEntityTooLarge,
				msg:    fmt.Sprintf("screenshot %q exceeds %d MB", fh.Filename, maxScreenshotMB),
			}
		}
		// Trust the sniffed bytes, not the client-supplied Content-Type header.
		sniffed := http.DetectContentType(data)
		if _, ok := allowedMIME[sniffed]; !ok {
			return nil, &validationError{
				status: http.StatusUnsupportedMediaType,
				msg:    fmt.Sprintf("screenshot %q content does not match an allowed image type", fh.Filename),
			}
		}
		out = append(out, sink.Screenshot{
			Filename:    fh.Filename,
			ContentType: sniffed,
			Data:        data,
		})
	}
	return out, nil
}

func newID() (string, error) {
	b := make([]byte, 12)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "fb_" + hex.EncodeToString(b), nil
}
