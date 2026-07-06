package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"openfeedback/internal/project"
)

// PostgresProjectStore persists project configuration in Cloud SQL (Postgres).
type PostgresProjectStore struct {
	pool *pgxpool.Pool
}

// NewPostgresProjectStore opens a pgxpool and validates connectivity.
func NewPostgresProjectStore(ctx context.Context, dsn string) (*PostgresProjectStore, error) {
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return nil, fmt.Errorf("open postgres pool: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	return &PostgresProjectStore{pool: pool}, nil
}

// Migrate creates the projects table and applies any missing schema changes.
func (s *PostgresProjectStore) Migrate(ctx context.Context) error {
	_, err := s.pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS projects (
			id             TEXT PRIMARY KEY,
			secret_hash    TEXT NOT NULL,
			webhook_url    TEXT NOT NULL,
			theme          JSONB,
			form_schema    JSONB,
			feedback_count INTEGER NOT NULL DEFAULT 0,
			created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);
		ALTER TABLE projects ADD COLUMN IF NOT EXISTS feedback_count INTEGER NOT NULL DEFAULT 0;
		ALTER TABLE projects ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
		ALTER TABLE projects ADD COLUMN IF NOT EXISTS page_rules JSONB;
		ALTER TABLE projects ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE;
	`)
	return err
}

func (s *PostgresProjectStore) Close() { s.pool.Close() }

func (s *PostgresProjectStore) CreateProject(ctx context.Context, p project.Project) error {
	enabled := p.Enabled == nil || *p.Enabled
	_, err := s.pool.Exec(ctx,
		`INSERT INTO projects (id, name, secret_hash, webhook_url, theme, form_schema, page_rules, enabled)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		p.ID, p.Name, p.SecretHash, p.WebhookURL,
		nullableJSON(p.Theme), nullableJSON(p.FormSchema), nullableJSON(p.PageRules), enabled,
	)
	return err
}

func (s *PostgresProjectStore) GetProject(ctx context.Context, id string) (project.Project, error) {
	var p project.Project
	var theme, formSchema, pageRules []byte
	var enabled bool
	err := s.pool.QueryRow(ctx,
		`SELECT id, name, secret_hash, webhook_url, theme, form_schema, page_rules, enabled, feedback_count, created_at
		 FROM projects WHERE id = $1`, id,
	).Scan(&p.ID, &p.Name, &p.SecretHash, &p.WebhookURL, &theme, &formSchema, &pageRules, &enabled, &p.FeedbackCount, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return project.Project{}, ErrProjectNotFound
	}
	if err != nil {
		return project.Project{}, err
	}
	p.Theme = json.RawMessage(theme)
	p.FormSchema = json.RawMessage(formSchema)
	p.PageRules = json.RawMessage(pageRules)
	p.Enabled = &enabled
	return p, nil
}

func (s *PostgresProjectStore) UpdateProject(ctx context.Context, id string, patch project.Patch) error {
	tag, err := s.pool.Exec(ctx,
		`UPDATE projects
		 SET name        = COALESCE($2, name),
		     webhook_url = COALESCE($3, webhook_url),
		     theme       = COALESCE($4, theme),
		     form_schema = COALESCE($5, form_schema),
		     page_rules  = COALESCE($6, page_rules),
		     enabled     = COALESCE($7, enabled)
		 WHERE id = $1`,
		id,
		patch.Name,
		patch.WebhookURL,
		nullableJSON(patch.Theme),
		nullableJSON(patch.FormSchema),
		nullableJSON(patch.PageRules),
		patch.Enabled,
	)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrProjectNotFound
	}
	return nil
}

func (s *PostgresProjectStore) DeleteProject(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM projects WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrProjectNotFound
	}
	return nil
}

func (s *PostgresProjectStore) IncrementFeedbackCount(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx,
		`UPDATE projects SET feedback_count = feedback_count + 1 WHERE id = $1`, id,
	)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrProjectNotFound
	}
	return nil
}

func nullableJSON(raw json.RawMessage) any {
	if len(raw) == 0 {
		return nil
	}
	return []byte(raw)
}
