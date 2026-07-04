package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"openfeedback/internal/auth"
	"openfeedback/internal/config"
	feedbackhandler "openfeedback/internal/handler/feedback"
	projecthandler "openfeedback/internal/handler/project"
	"openfeedback/internal/sink"
	"openfeedback/internal/store"
)

func main() {
	if err := run(); err != nil {
		slog.Default().Error("server exited with error", slog.String("error", err.Error()))
		os.Exit(1)
	}
}

const shutdownTimeout = 15 * time.Second

func run() error {
	cfg, err := config.Load()
	if err != nil {
		slog.Default().Error("failed to load config", slog.String("error", err.Error()))
		return err
	}

	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))
	slog.SetDefault(logger)

	ctx := context.Background()

	// Project store: Postgres when DATABASE_URL is set, file-backed otherwise.
	fileStore, err := store.NewFileProjectStore(filepath.Join(cfg.MediaDir, "..", "projects.json"))
	if err != nil {
		return fmt.Errorf("open file project store: %w", err)
	}
	var projectStore store.ProjectStore = fileStore
	var pgStore *store.PostgresProjectStore
	if cfg.DatabaseURL != "" {
		pg, err := store.NewPostgresProjectStore(ctx, cfg.DatabaseURL)
		if err != nil {
			return err
		}
		if err := pg.Migrate(ctx); err != nil {
			pg.Close()
			return err
		}
		pgStore = pg
		projectStore = pg
		slog.Default().Info("postgres project store connected")
	}

	blobStore, err := store.NewLocalStore(cfg.MediaDir, cfg.PublicURL)
	if err != nil {
		if pgStore != nil {
			pgStore.Close()
		}
		return err
	}

	outSink := buildSink(cfg)
	fbHandler := feedbackhandler.NewHandler(outSink, blobStore, projectStore)
	projHandler := projecthandler.NewHandler(projectStore)
	guard := auth.New(cfg.ProjectKey, cfg.AllowedOrigins, cfg.RateLimitPerMin)

	mux := http.NewServeMux()

	// Legacy feedback endpoint (guarded by project key + origin)
	mux.Handle("POST /v1/feedback", guard.Wrap(http.HandlerFunc(fbHandler.Submit)))
	mux.Handle("OPTIONS /v1/feedback", guard.Wrap(http.HandlerFunc(fbHandler.Submit)))

	// Project management API (open CORS — secret auth via Bearer token)
	mux.HandleFunc("POST /v1/projects", withCORS(projHandler.Create))
	mux.HandleFunc("GET /v1/projects/{id}/config", withCORS(projHandler.GetConfig))
	mux.HandleFunc("PATCH /v1/projects/{id}", withCORS(projHandler.Update))
	mux.HandleFunc("DELETE /v1/projects/{id}", withCORS(projHandler.Delete))
	// SaaS feedback endpoint — no project-key guard; project_id in body authenticates via lookup
	mux.HandleFunc("POST /v1/projects/{id}/feedback", withCORS(fbHandler.Submit))
	corsOpts := func(w http.ResponseWriter, _ *http.Request) {
		setCORSHeaders(w)
		w.WriteHeader(http.StatusNoContent)
	}
	mux.HandleFunc("OPTIONS /v1/projects", corsOpts)
	mux.HandleFunc("OPTIONS /v1/projects/{id}", corsOpts)
	mux.HandleFunc("OPTIONS /v1/projects/{id}/config", corsOpts)
	mux.HandleFunc("OPTIONS /v1/projects/{id}/feedback", corsOpts)

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.Handle("GET /media/", http.StripPrefix("/media/", http.FileServer(http.Dir(cfg.MediaDir))))

	srv := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: mux,
	}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	errCh := make(chan error, 1)
	go func() {
		slog.Default().Info("starting openfeedback server",
			slog.String("addr", srv.Addr),
			slog.String("public_url", cfg.PublicURL),
			slog.Int("rate_limit_per_min", cfg.RateLimitPerMin),
		)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		return err
	case sig := <-sigCh:
		slog.Default().Info("received signal, shutting down", slog.String("signal", sig.String()))
	}

	shutCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(shutCtx); err != nil {
		guard.Close()
		if pgStore != nil {
			pgStore.Close()
		}
		return err
	}
	guard.Close()
	if pgStore != nil {
		pgStore.Close()
	}
	slog.Default().Info("server stopped")
	return nil
}

func buildSink(cfg config.Config) sink.Sink {
	var sinks []sink.Sink
	if cfg.SlackWebhookURL != "" {
		sinks = append(sinks, sink.NewSlackSink(cfg.SlackWebhookURL))
	}
	if len(sinks) == 0 {
		slog.Default().Warn("no delivery sink configured (OPENFEEDBACK_SLACK_WEBHOOK_URL is empty); " +
			"feedback will only be logged to stdout and NOT delivered anywhere")
		sinks = append(sinks, sink.NewStdoutSink())
	}
	if len(sinks) == 1 {
		return sinks[0]
	}
	return sink.NewMultiSink(sinks...)
}

func withCORS(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		setCORSHeaders(w)
		h(w, r)
	}
}

func setCORSHeaders(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
}
