package store

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNewLocalStoreCreatesDir(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "nested", "media")
	s, err := NewLocalStore(dir, "http://localhost:8080")
	if err != nil {
		t.Fatalf("NewLocalStore: %v", err)
	}
	if s == nil {
		t.Fatal("store is nil")
	}
	info, err := os.Stat(dir)
	if err != nil {
		t.Fatalf("media dir not created: %v", err)
	}
	if !info.IsDir() {
		t.Fatal("media path is not a directory")
	}
}

func TestSaveWritesFile(t *testing.T) {
	dir := t.TempDir()
	s, err := NewLocalStore(dir, "http://localhost:8080")
	if err != nil {
		t.Fatalf("NewLocalStore: %v", err)
	}

	data := []byte("fake image bytes")
	url, err := s.Save(context.Background(), "screenshot.png", "image/png", data)
	if err != nil {
		t.Fatalf("Save: %v", err)
	}

	if !strings.HasPrefix(url, "http://localhost:8080/media/") {
		t.Errorf("url = %q, want prefix http://localhost:8080/media/", url)
	}
	if !strings.HasSuffix(url, "-screenshot.png") {
		t.Errorf("url = %q, want suffix -screenshot.png", url)
	}

	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatalf("read dir: %v", err)
	}
	if len(entries) != 1 {
		t.Fatalf("expected 1 file, got %d", len(entries))
	}

	content, err := os.ReadFile(filepath.Join(dir, entries[0].Name()))
	if err != nil {
		t.Fatalf("read file: %v", err)
	}
	if string(content) != "fake image bytes" {
		t.Errorf("content = %q", content)
	}
}

func TestSaveUniqueNames(t *testing.T) {
	dir := t.TempDir()
	s, err := NewLocalStore(dir, "http://localhost:8080")
	if err != nil {
		t.Fatalf("NewLocalStore: %v", err)
	}

	url1, _ := s.Save(context.Background(), "file.png", "image/png", []byte("a"))
	url2, _ := s.Save(context.Background(), "file.png", "image/png", []byte("b"))

	if url1 == url2 {
		t.Errorf("two saves with same name should produce different URLs")
	}
}

func TestSafeNameSanitizes(t *testing.T) {
	tests := []struct {
		input, want string
	}{
		{"normal.png", "normal.png"},
		{"../../../etc/passwd", "passwd"},
		{"file with spaces.png", "file_with_spaces.png"},
		{"<script>alert.png", "script_alert.png"},
		{"", "file"},
		{"...", "file"},
	}
	for _, tc := range tests {
		got := safeName(tc.input)
		if got != tc.want {
			t.Errorf("safeName(%q) = %q, want %q", tc.input, got, tc.want)
		}
	}
}

func TestPublicURLTrailingSlash(t *testing.T) {
	dir := t.TempDir()
	s, err := NewLocalStore(dir, "http://localhost:8080/")
	if err != nil {
		t.Fatalf("NewLocalStore: %v", err)
	}
	url, err := s.Save(context.Background(), "img.png", "image/png", []byte("x"))
	if err != nil {
		t.Fatalf("Save: %v", err)
	}
	if strings.Contains(url, "//media") {
		t.Errorf("double slash in url: %q", url)
	}
}
