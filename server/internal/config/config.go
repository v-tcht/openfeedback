package config

import (
	"fmt"
	"log/slog"
	"os"
	"strconv"
	"strings"
)

const envPrefix = "OPENFEEDBACK_"

// Config holds all runtime configuration loaded from OPENFEEDBACK_* env vars.
type Config struct {
	Port            string
	ProjectKey      string
	AllowedOrigins  []string
	SlackWebhookURL string
	MediaDir        string
	PublicURL       string
	LogLevel        slog.Level
	RateLimitPerMin int
	DatabaseURL     string // Cloud SQL Postgres DSN; enables project management API
}

// Load reads configuration from the environment, applies defaults, and validates
// required fields. It returns an error describing the first problem found.
func Load() (Config, error) {
	cfg := Config{
		Port:            getenv("PORT", "8080"),
		ProjectKey:      getenv("PROJECT_KEY", ""),
		SlackWebhookURL: getenv("SLACK_WEBHOOK_URL", ""),
		MediaDir:        getenv("MEDIA_DIR", "./data/media"),
		DatabaseURL:     getenv("DATABASE_URL", ""),
	}

	rawOrigins := getenv("ALLOWED_ORIGINS", "")
	// Default to allowing all origins in dev/SaaS mode (no explicit key or DB configured).
	if strings.TrimSpace(rawOrigins) == "" && (cfg.DatabaseURL != "" || cfg.ProjectKey == "") {
		rawOrigins = "*"
	}
	if strings.TrimSpace(rawOrigins) == "" {
		return Config{}, fmt.Errorf("%sALLOWED_ORIGINS is required (comma-separated, '*' for any)", envPrefix)
	}
	for _, o := range strings.Split(rawOrigins, ",") {
		if o = strings.TrimSpace(o); o != "" {
			cfg.AllowedOrigins = append(cfg.AllowedOrigins, o)
		}
	}
	if len(cfg.AllowedOrigins) == 0 {
		return Config{}, fmt.Errorf("%sALLOWED_ORIGINS is required (comma-separated, '*' for any)", envPrefix)
	}

	cfg.PublicURL = getenv("PUBLIC_URL", "http://localhost:"+cfg.Port)

	lvl, err := parseLevel(getenv("LOG_LEVEL", "info"))
	if err != nil {
		return Config{}, err
	}
	cfg.LogLevel = lvl

	rate := getenv("RATE_LIMIT_PER_MIN", "30")
	n, err := strconv.Atoi(rate)
	if err != nil || n < 0 {
		return Config{}, fmt.Errorf("%sRATE_LIMIT_PER_MIN must be a non-negative integer, got %q", envPrefix, rate)
	}
	cfg.RateLimitPerMin = n

	return cfg, nil
}

func getenv(key, def string) string {
	if v, ok := os.LookupEnv(envPrefix + key); ok {
		return v
	}
	return def
}

func parseLevel(s string) (slog.Level, error) {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "debug":
		return slog.LevelDebug, nil
	case "info", "":
		return slog.LevelInfo, nil
	case "warn", "warning":
		return slog.LevelWarn, nil
	case "error":
		return slog.LevelError, nil
	default:
		return 0, fmt.Errorf("%sLOG_LEVEL must be one of debug|info|warn|error, got %q", envPrefix, s)
	}
}
