package store

import (
	"context"
	"sync"

	"openfeedback/internal/project"
)

// MemoryProjectStore is a thread-safe in-memory ProjectStore for local
// development when no DATABASE_URL is configured. Data is lost on restart.
type MemoryProjectStore struct {
	mu       sync.RWMutex
	projects map[string]project.Project
}

func NewMemoryProjectStore() *MemoryProjectStore {
	return &MemoryProjectStore{projects: make(map[string]project.Project)}
}

func (s *MemoryProjectStore) CreateProject(_ context.Context, p project.Project) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.projects[p.ID] = p
	return nil
}

func (s *MemoryProjectStore) GetProject(_ context.Context, id string) (project.Project, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	p, ok := s.projects[id]
	if !ok {
		return project.Project{}, ErrProjectNotFound
	}
	return p, nil
}

func (s *MemoryProjectStore) UpdateProject(_ context.Context, id string, patch project.Patch) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.projects[id]
	if !ok {
		return ErrProjectNotFound
	}
	if patch.Name != nil {
		p.Name = *patch.Name
	}
	if patch.WebhookURL != nil {
		p.WebhookURL = *patch.WebhookURL
	}
	if len(patch.Theme) > 0 {
		p.Theme = patch.Theme
	}
	if len(patch.FormSchema) > 0 {
		p.FormSchema = patch.FormSchema
	}
	if len(patch.PageRules) > 0 {
		p.PageRules = patch.PageRules
	}
	if patch.Enabled != nil {
		p.Enabled = patch.Enabled
	}
	s.projects[id] = p
	return nil
}

func (s *MemoryProjectStore) DeleteProject(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.projects[id]; !ok {
		return ErrProjectNotFound
	}
	delete(s.projects, id)
	return nil
}

func (s *MemoryProjectStore) IncrementFeedbackCount(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.projects[id]
	if !ok {
		return ErrProjectNotFound
	}
	p.FeedbackCount++
	s.projects[id] = p
	return nil
}
