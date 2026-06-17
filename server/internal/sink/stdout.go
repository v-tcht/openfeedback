package sink

import (
	"context"
	"log/slog"
)

// StdoutSink logs feedback to slog. It is the out-of-the-box fallback so the
// server runs locally without any external destination configured.
type StdoutSink struct{}

func NewStdoutSink() *StdoutSink { return &StdoutSink{} }

func (s *StdoutSink) Send(_ context.Context, fb Feedback) error {
	urls := make([]string, 0, len(fb.Screenshots))
	for _, sc := range fb.Screenshots {
		urls = append(urls, sc.URL)
	}
	slog.Default().Info("feedback received",
		slog.String("id", fb.ID),
		slog.String("title", fb.Title),
		slog.String("description", fb.Description),
		slog.String("user_name", fb.UserName),
		slog.String("user_email", fb.UserEmail),
		slog.Any("screenshots", urls),
	)
	return nil
}
