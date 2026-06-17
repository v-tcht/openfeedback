package sink

import (
	"context"
	"errors"
)

// MultiSink fans a submission out to every configured sink. It attempts all
// sinks and aggregates their errors so one failing destination does not mask
// the others.
type MultiSink struct {
	sinks []Sink
}

func NewMultiSink(sinks ...Sink) *MultiSink {
	return &MultiSink{sinks: sinks}
}

func (m *MultiSink) Send(ctx context.Context, fb Feedback) error {
	var errs []error
	for _, s := range m.sinks {
		if err := s.Send(ctx, fb); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}
