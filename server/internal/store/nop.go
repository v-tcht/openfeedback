package store

import "context"

// NopStore discards screenshot data and returns empty URLs. Used when no
// OPENFEEDBACK_MEDIA_DIR is configured.
type NopStore struct{}

func (NopStore) Save(_ context.Context, _, _ string, _ []byte) (string, error) {
	return "", nil
}
