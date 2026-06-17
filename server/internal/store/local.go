package store

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// unsafeName matches characters we strip from client-supplied filenames before
// they touch the filesystem or a URL path.
var unsafeName = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

// LocalStore writes blobs to a directory on local disk and serves them back via
// PublicURL + "/media/<name>".
type LocalStore struct {
	dir       string
	publicURL string
}

// NewLocalStore creates the media directory if needed and returns a store that
// serves files under publicURL. publicURL should not have a trailing slash.
func NewLocalStore(dir, publicURL string) (*LocalStore, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("create media dir %q: %w", dir, err)
	}
	return &LocalStore{
		dir:       dir,
		publicURL: strings.TrimRight(publicURL, "/"),
	}, nil
}

// Save writes data to "<dir>/<randomhex>-<safeName>" and returns its public URL.
// The random prefix guarantees uniqueness; the sanitized original name keeps the
// stored file human-recognisable while staying confined to the media dir.
func (s *LocalStore) Save(_ context.Context, name, _ string, data []byte) (string, error) {
	prefix, err := randomHex(8)
	if err != nil {
		return "", fmt.Errorf("generate name prefix: %w", err)
	}
	stored := prefix + "-" + safeName(name)
	path := filepath.Join(s.dir, stored)
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write blob %q: %w", path, err)
	}
	return s.publicURL + "/media/" + stored, nil
}

func safeName(name string) string {
	name = filepath.Base(name)
	name = unsafeName.ReplaceAllString(name, "_")
	name = strings.Trim(name, "._")
	if name == "" {
		return "file"
	}
	return name
}

func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
