package project

import (
	"encoding/json"
	"time"
)

type Project struct {
	ID            string
	Name          string
	SecretHash    string
	WebhookURL    string
	Theme         json.RawMessage
	FormSchema    json.RawMessage
	PageRules     json.RawMessage
	Enabled       *bool // nil means enabled (backward compat with data that predates this field)
	FeedbackCount int
	CreatedAt     time.Time
}

// Config is the public subset of a Project returned to the widget on init.
type Config struct {
	Name          string          `json:"name,omitempty"`
	Theme         json.RawMessage `json:"theme,omitempty"`
	FormSchema    json.RawMessage `json:"formSchema,omitempty"`
	PageRules     json.RawMessage `json:"pageRules,omitempty"`
	Enabled       bool            `json:"enabled"`
	FeedbackCount int             `json:"feedbackCount"`
}

// Patch carries the fields the owner may update via PATCH /v1/projects/:id.
type Patch struct {
	Name       *string
	WebhookURL *string
	Theme      json.RawMessage
	FormSchema json.RawMessage
	PageRules  json.RawMessage
	Enabled    *bool
}
