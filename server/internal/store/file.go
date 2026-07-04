package store

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"

	"openfeedback/internal/project"
)

// FileProjectStore persists projects to a JSON file on disk. It is intended
// for local development when no DATABASE_URL is configured.
type FileProjectStore struct {
	mu       sync.RWMutex
	path     string
	projects map[string]project.Project
}

func NewFileProjectStore(path string) (*FileProjectStore, error) {
	s := &FileProjectStore{
		path:     path,
		projects: make(map[string]project.Project),
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	data, err := os.ReadFile(path)
	if err != nil && !os.IsNotExist(err) {
		return nil, err
	}
	if len(data) > 0 {
		if err := json.Unmarshal(data, &s.projects); err != nil {
			return nil, err
		}
	}
	return s, nil
}

func (s *FileProjectStore) save() error {
	data, err := json.MarshalIndent(s.projects, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(s.path, data, 0o644)
}

func (s *FileProjectStore) CreateProject(_ context.Context, p project.Project) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.projects[p.ID] = p
	return s.save()
}

func (s *FileProjectStore) GetProject(_ context.Context, id string) (project.Project, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	p, ok := s.projects[id]
	if !ok {
		return project.Project{}, ErrProjectNotFound
	}
	return p, nil
}

func (s *FileProjectStore) UpdateProject(_ context.Context, id string, patch project.Patch) error {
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
	return s.save()
}

func (s *FileProjectStore) DeleteProject(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.projects[id]; !ok {
		return ErrProjectNotFound
	}
	delete(s.projects, id)
	return s.save()
}

func (s *FileProjectStore) IncrementFeedbackCount(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.projects[id]
	if !ok {
		return ErrProjectNotFound
	}
	p.FeedbackCount++
	s.projects[id] = p
	return s.save()
}
