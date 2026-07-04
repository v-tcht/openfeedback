package config

import (
	"log/slog"
	"testing"
)

func setEnv(t *testing.T, kvs map[string]string) {
	t.Helper()
	for k, v := range kvs {
		t.Setenv("OPENFEEDBACK_"+k, v)
	}
}

func validEnv() map[string]string {
	return map[string]string{
		"PROJECT_KEY":     "pk_test_abc",
		"ALLOWED_ORIGINS": "https://app.example.com",
	}
}

func TestLoadMinimalValid(t *testing.T) {
	setEnv(t, validEnv())

	cfg, err := Load()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.ProjectKey != "pk_test_abc" {
		t.Errorf("ProjectKey = %q", cfg.ProjectKey)
	}
	if cfg.Port != "8080" {
		t.Errorf("Port = %q, want default 8080", cfg.Port)
	}
	if cfg.MediaDir != "./data/media" {
		t.Errorf("MediaDir = %q, want default", cfg.MediaDir)
	}
	if cfg.RateLimitPerMin != 30 {
		t.Errorf("RateLimitPerMin = %d, want 30", cfg.RateLimitPerMin)
	}
	if cfg.LogLevel != slog.LevelInfo {
		t.Errorf("LogLevel = %v, want info", cfg.LogLevel)
	}
	if len(cfg.AllowedOrigins) != 1 || cfg.AllowedOrigins[0] != "https://app.example.com" {
		t.Errorf("AllowedOrigins = %v", cfg.AllowedOrigins)
	}
}

func TestLoadMissingProjectKey(t *testing.T) {
	t.Setenv("OPENFEEDBACK_ALLOWED_ORIGINS", "*")
	cfg, err := Load()
	if err != nil {
		t.Fatalf("unexpected error: %v (PROJECT_KEY is optional)", err)
	}
	if cfg.ProjectKey != "" {
		t.Errorf("ProjectKey = %q, want empty", cfg.ProjectKey)
	}
}

func TestLoadMissingOrigins(t *testing.T) {
	t.Setenv("OPENFEEDBACK_PROJECT_KEY", "pk_test")
	if _, err := Load(); err == nil {
		t.Fatal("expected error for missing ALLOWED_ORIGINS")
	}
}

func TestLoadMultipleOrigins(t *testing.T) {
	env := validEnv()
	env["ALLOWED_ORIGINS"] = "https://a.com, https://b.com ,https://c.com"
	setEnv(t, env)

	cfg, err := Load()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(cfg.AllowedOrigins) != 3 {
		t.Fatalf("expected 3 origins, got %d: %v", len(cfg.AllowedOrigins), cfg.AllowedOrigins)
	}
	if cfg.AllowedOrigins[1] != "https://b.com" {
		t.Errorf("origin[1] = %q, want trimmed value", cfg.AllowedOrigins[1])
	}
}

func TestLoadCustomPort(t *testing.T) {
	env := validEnv()
	env["PORT"] = "9090"
	setEnv(t, env)

	cfg, err := Load()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.Port != "9090" {
		t.Errorf("Port = %q", cfg.Port)
	}
	if cfg.PublicURL != "http://localhost:9090" {
		t.Errorf("PublicURL = %q, want default with custom port", cfg.PublicURL)
	}
}

func TestLoadInvalidLogLevel(t *testing.T) {
	env := validEnv()
	env["LOG_LEVEL"] = "TRACE"
	setEnv(t, env)

	if _, err := Load(); err == nil {
		t.Fatal("expected error for invalid log level")
	}
}

func TestLoadInvalidRateLimit(t *testing.T) {
	env := validEnv()
	env["RATE_LIMIT_PER_MIN"] = "notanumber"
	setEnv(t, env)

	if _, err := Load(); err == nil {
		t.Fatal("expected error for non-numeric rate limit")
	}
}

func TestLoadNegativeRateLimit(t *testing.T) {
	env := validEnv()
	env["RATE_LIMIT_PER_MIN"] = "-5"
	setEnv(t, env)

	if _, err := Load(); err == nil {
		t.Fatal("expected error for negative rate limit")
	}
}

func TestLoadAllLogLevels(t *testing.T) {
	levels := map[string]slog.Level{
		"debug":   slog.LevelDebug,
		"info":    slog.LevelInfo,
		"warn":    slog.LevelWarn,
		"warning": slog.LevelWarn,
		"error":   slog.LevelError,
	}
	for name, want := range levels {
		t.Run(name, func(t *testing.T) {
			env := validEnv()
			env["LOG_LEVEL"] = name
			setEnv(t, env)
			cfg, err := Load()
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if cfg.LogLevel != want {
				t.Errorf("LogLevel = %v, want %v", cfg.LogLevel, want)
			}
		})
	}
}
