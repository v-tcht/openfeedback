package sink

import (
	"context"

	"openfeedback/internal/feedback"
)

// Screenshot is a stored screenshot attached to a feedback submission. URL points
// at the persisted blob; Data holds the raw bytes for sinks that upload inline.
type Screenshot struct {
	Filename    string
	ContentType string
	URL         string
	Data        []byte
}

// Feedback is a fully validated feedback submission ready to be delivered.
type Feedback struct {
	ID          string
	Title       string
	Description string
	FormData    map[string]any // dynamic fields when a FormSchema is used
	UserName    string
	UserEmail   string
	Environment feedback.Environment
	Screenshots []Screenshot
}

// Sink delivers a feedback submission to a downstream destination.
type Sink interface {
	Send(ctx context.Context, fb Feedback) error
}
