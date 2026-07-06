package project

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"

	"openfeedback/internal/httputil"
	"openfeedback/internal/project"
	"openfeedback/internal/store"
)

type Handler struct {
	store store.ProjectStore
}

func NewHandler(s store.ProjectStore) *Handler {
	return &Handler{store: s}
}

type createRequest struct {
	Name       string          `json:"name,omitempty"`
	WebhookURL string          `json:"webhookUrl"`
	Theme      json.RawMessage `json:"theme,omitempty"`
	FormSchema json.RawMessage `json:"formSchema,omitempty"`
}

type createResponse struct {
	ProjectID string `json:"projectId"`
	Secret    string `json:"secret"`
}

type patchRequest struct {
	Name       *string         `json:"name,omitempty"`
	WebhookURL *string         `json:"webhookUrl,omitempty"`
	Theme      json.RawMessage `json:"theme,omitempty"`
	FormSchema json.RawMessage `json:"formSchema,omitempty"`
	PageRules  json.RawMessage `json:"pageRules,omitempty"`
	Enabled    *bool           `json:"enabled,omitempty"`
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req createRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if strings.TrimSpace(req.WebhookURL) == "" {
		httputil.WriteError(w, http.StatusUnprocessableEntity, "webhookUrl is required")
		return
	}

	secret, err := generateSecret()
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(secret), bcrypt.DefaultCost)
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	id, err := generateID()
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}

	name := strings.TrimSpace(req.Name)
	if name == "" {
		name = "My Project"
	}

	trueVal := true
	p := project.Project{
		ID:         id,
		Name:       name,
		SecretHash: string(hash),
		WebhookURL: strings.TrimSpace(req.WebhookURL),
		Theme:      req.Theme,
		FormSchema: req.FormSchema,
		Enabled:    &trueVal,
	}
	if err := h.store.CreateProject(r.Context(), p); err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "could not save project")
		return
	}

	httputil.WriteJSON(w, http.StatusCreated, createResponse{ProjectID: id, Secret: secret})
}

func (h *Handler) GetConfig(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	p, err := h.store.GetProject(r.Context(), id)
	if errors.Is(err, store.ErrProjectNotFound) {
		httputil.WriteError(w, http.StatusNotFound, "project not found")
		return
	}
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	cfg := project.Config{
		Name:          p.Name,
		Theme:         p.Theme,
		FormSchema:    p.FormSchema,
		PageRules:     p.PageRules,
		Enabled:       p.Enabled == nil || *p.Enabled,
		FeedbackCount: p.FeedbackCount,
	}
	httputil.WriteJSON(w, http.StatusOK, cfg)
}

func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	secret, ok := bearerToken(r)
	if !ok {
		httputil.WriteError(w, http.StatusUnauthorized, "missing or malformed Authorization header")
		return
	}

	p, err := h.store.GetProject(r.Context(), id)
	if errors.Is(err, store.ErrProjectNotFound) {
		httputil.WriteError(w, http.StatusNotFound, "project not found")
		return
	}
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(p.SecretHash), []byte(secret)); err != nil {
		if errors.Is(err, bcrypt.ErrMismatchedHashAndPassword) {
			httputil.WriteError(w, http.StatusForbidden, "invalid secret")
		} else {
			httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		}
		return
	}

	var req patchRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httputil.WriteError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	patch := project.Patch{
		Name:       req.Name,
		WebhookURL: req.WebhookURL,
		Theme:      req.Theme,
		FormSchema: req.FormSchema,
		PageRules:  req.PageRules,
		Enabled:    req.Enabled,
	}
	if err := h.store.UpdateProject(r.Context(), id, patch); err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "could not update project")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	secret, ok := bearerToken(r)
	if !ok {
		httputil.WriteError(w, http.StatusUnauthorized, "missing or malformed Authorization header")
		return
	}

	p, err := h.store.GetProject(r.Context(), id)
	if errors.Is(err, store.ErrProjectNotFound) {
		httputil.WriteError(w, http.StatusNotFound, "project not found")
		return
	}
	if err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(p.SecretHash), []byte(secret)); err != nil {
		if errors.Is(err, bcrypt.ErrMismatchedHashAndPassword) {
			httputil.WriteError(w, http.StatusForbidden, "invalid secret")
		} else {
			httputil.WriteError(w, http.StatusInternalServerError, "internal server error")
		}
		return
	}

	if err := h.store.DeleteProject(r.Context(), id); err != nil {
		httputil.WriteError(w, http.StatusInternalServerError, "could not delete project")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func generateID() (string, error) {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "proj_" + hex.EncodeToString(b), nil
}

func generateSecret() (string, error) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "sk_" + hex.EncodeToString(b), nil
}

func bearerToken(r *http.Request) (string, bool) {
	v := r.Header.Get("Authorization")
	const prefix = "Bearer "
	if !strings.HasPrefix(v, prefix) {
		return "", false
	}
	t := strings.TrimSpace(v[len(prefix):])
	return t, t != ""
}
