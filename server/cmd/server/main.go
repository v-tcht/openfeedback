package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"openfeedback/internal/auth"
	"openfeedback/internal/config"
	feedback "openfeedback/internal/handler/feedback"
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

	blobStore, err := store.NewLocalStore(cfg.MediaDir, cfg.PublicURL)
	if err != nil {
		return err
	}

	outSink := buildSink(cfg)
	handler := feedback.NewHandler(outSink, blobStore)
	guard := auth.New(cfg.ProjectKey, cfg.AllowedOrigins, cfg.RateLimitPerMin)

	mux := http.NewServeMux()
	mux.Handle("POST /v1/feedback", guard.Wrap(http.HandlerFunc(handler.Submit)))
	mux.Handle("OPTIONS /v1/feedback", guard.Wrap(http.HandlerFunc(handler.Submit)))
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.Handle("GET /media/", http.StripPrefix("/media/", http.FileServer(http.Dir(cfg.MediaDir))))

	srv := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: mux,
	}

	// Shut down gracefully on SIGINT/SIGTERM so in-flight requests can complete.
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

	ctx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		guard.Close()
		return err
	}
	guard.Close()
	slog.Default().Info("server stopped")
	return nil
}

// buildSink wires the configured destinations. With no Slack webhook it falls
// back to the stdout sink so the server always has at least one sink and runs
// out-of-the-box, while loudly warning that feedback is only being logged.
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
