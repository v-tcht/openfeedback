package feedback

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"openfeedback/internal/sink"
	appstore "openfeedback/internal/store"
)

// fakeSink records the last feedback sent and optionally fails.
type fakeSink struct {
	failErr error
	got     *sink.Feedback
}

func (f *fakeSink) Send(_ context.Context, fb sink.Feedback) error {
	if f.failErr != nil {
		return f.failErr
	}
	cp := fb
	f.got = &cp
	return nil
}

// memStore is an in-memory BlobStore returning a deterministic URL.
type memStore struct {
	saved int
}

func (m *memStore) Save(_ context.Context, name, _ string, _ []byte) (string, error) {
	m.saved++
	return "http://example.test/media/" + name, nil
}

// pngBytes is a minimal valid PNG header so http.DetectContentType sniffs image/png.
var pngBytes = []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0}

type field struct {
	name, value string
}

type filePart struct {
	field       string
	filename    string
	contentType string
	data        []byte
}

func buildMultipart(t *testing.T, fields []field, files []filePart) (*bytes.Buffer, string) {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for _, f := range fields {
		if err := w.WriteField(f.name, f.value); err != nil {
			t.Fatalf("write field: %v", err)
		}
	}
	for _, fp := range files {
		hdr := make(map[string][]string)
		hdr["Content-Disposition"] = []string{
			`form-data; name="` + fp.field + `"; filename="` + fp.filename + `"`,
		}
		if fp.contentType != "" {
			hdr["Content-Type"] = []string{fp.contentType}
		}
		part, err := w.CreatePart(hdr)
		if err != nil {
			t.Fatalf("create part: %v", err)
		}
		if _, err := part.Write(fp.data); err != nil {
			t.Fatalf("write part: %v", err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatalf("close writer: %v", err)
	}
	return &buf, w.FormDataContentType()
}

func TestSubmitValidation(t *testing.T) {
	validImage := filePart{field: "screenshots", filename: "a.png", contentType: "image/png", data: pngBytes}

	tests := []struct {
		name       string
		fields     []field
		files      []filePart
		wantStatus int
	}{
		{
			name:       "missing title",
			fields:     []field{{"description", "something is broken"}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "blank title",
			fields:     []field{{"title", "   "}, {"description", "x"}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "title too long",
			fields:     []field{{"title", strings.Repeat("a", 256)}, {"description", "x"}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "missing description",
			fields:     []field{{"title", "bug"}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "oversized description",
			fields:     []field{{"title", "bug"}, {"description", strings.Repeat("a", 10001)}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "user_email too long",
			fields:     []field{{"title", "bug"}, {"description", "x"}, {"user_email", strings.Repeat("a", 256)}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "invalid environment json",
			fields:     []field{{"title", "bug"}, {"description", "x"}, {"environment", "{not json"}},
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "bad mime header",
			fields:     []field{{"title", "bug"}, {"description", "x"}},
			files:      []filePart{{field: "screenshots", filename: "a.txt", contentType: "text/plain", data: []byte("hi")}},
			wantStatus: http.StatusUnsupportedMediaType,
		},
		{
			name:       "mime header ok but content not an image",
			fields:     []field{{"title", "bug"}, {"description", "x"}},
			files:      []filePart{{field: "screenshots", filename: "a.png", contentType: "image/png", data: []byte("this is plain text not an image")}},
			wantStatus: http.StatusUnsupportedMediaType,
		},
		{
			name:   "too many screenshots",
			fields: []field{{"title", "bug"}, {"description", "x"}},
			files: func() []filePart {
				fps := make([]filePart, maxScreenshotCount+1)
				for i := range fps {
					fps[i] = validImage
				}
				return fps
			}(),
			wantStatus: http.StatusUnprocessableEntity,
		},
		{
			name:       "valid with screenshot",
			fields:     []field{{"title", "bug"}, {"description", "broken"}, {"user_name", "Ada"}},
			files:      []filePart{validImage},
			wantStatus: http.StatusOK,
		},
		{
			name:       "valid without screenshot",
			fields:     []field{{"title", "bug"}, {"description", "broken"}},
			wantStatus: http.StatusOK,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			h := NewHandler(&fakeSink{}, &memStore{}, appstore.NoopProjectStore{})
			body, ct := buildMultipart(t, tc.fields, tc.files)
			req := httptest.NewRequest(http.MethodPost, "/v1/feedback", body)
			req.Header.Set("Content-Type", ct)
			rec := httptest.NewRecorder()

			h.Submit(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantStatus != http.StatusOK {
				return
			}
			var resp response
			if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			if !strings.HasPrefix(resp.ID, "fb_") {
				t.Errorf("id = %q, want fb_ prefix", resp.ID)
			}
			if resp.Screenshots == nil {
				t.Error("screenshots should be [] not null")
			}
			if len(resp.Screenshots) != len(tc.files) {
				t.Errorf("screenshots len = %d, want %d", len(resp.Screenshots), len(tc.files))
			}
		})
	}
}

func TestSubmitSinkFailure(t *testing.T) {
	h := NewHandler(&fakeSink{failErr: context.DeadlineExceeded}, &memStore{}, appstore.NoopProjectStore{})
	body, ct := buildMultipart(t, []field{{"title", "bug"}, {"description", "broken"}}, nil)
	req := httptest.NewRequest(http.MethodPost, "/v1/feedback", body)
	req.Header.Set("Content-Type", ct)
	rec := httptest.NewRecorder()

	h.Submit(rec, req)

	// Sink failure is non-fatal: the handler logs the error but still returns
	// 200 so the widget shows success to the user.
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
}
