package store

import (
	"context"
	"errors"

	"openfeedback/internal/project"
)

// ErrProjectNotFound is returned when a project ID has no matching record.
var ErrProjectNotFound = errors.New("project not found")

// NoopProjectStore is used when no database is configured. All reads return
// ErrProjectNotFound so the server keeps working in legacy (env-var) mode.
type NoopProjectStore struct{}

func (NoopProjectStore) CreateProject(_ context.Context, _ project.Project) error {
	return errors.New("database not configured")
}

func (NoopProjectStore) GetProject(_ context.Context, _ string) (project.Project, error) {
	return project.Project{}, ErrProjectNotFound
}

func (NoopProjectStore) UpdateProject(_ context.Context, _ string, _ project.Patch) error {
	return errors.New("database not configured")
}

func (NoopProjectStore) DeleteProject(_ context.Context, _ string) error {
	return errors.New("database not configured")
}

func (NoopProjectStore) IncrementFeedbackCount(_ context.Context, _ string) error {
	return errors.New("database not configured")
}
