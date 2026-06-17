package store

import "context"

// BlobStore persists screenshot bytes and returns a publicly reachable URL.
type BlobStore interface {
	Save(ctx context.Context, name, contentType string, data []byte) (url string, err error)
}
