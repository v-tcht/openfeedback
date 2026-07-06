package store

import (
	"context"

	"openfeedback/internal/project"
)

// ProjectStore persists project configuration.
type ProjectStore interface {
	CreateProject(ctx context.Context, p project.Project) error
	GetProject(ctx context.Context, id string) (project.Project, error)
	UpdateProject(ctx context.Context, id string, patch project.Patch) error
	DeleteProject(ctx context.Context, id string) error
	IncrementFeedbackCount(ctx context.Context, id string) error
}
