package sink

import (
	"context"
	"errors"
	"strings"
	"testing"

	"openfeedback/internal/feedback"
)

// --- Slack block formatting tests ---

func TestBuildBlocksMinimal(t *testing.T) {
	fb := Feedback{
		ID:          "fb_abc123",
		Title:       "Bug report",
		Description: "Something is broken",
	}
	blocks := buildBlocks(fb)

	if len(blocks) < 3 {
		t.Fatalf("expected at least 3 blocks (header, description, id), got %d", len(blocks))
	}
	if blocks[0].Type != "header" {
		t.Errorf("first block type = %q, want header", blocks[0].Type)
	}
	if blocks[0].Text.Text != "Bug report" {
		t.Errorf("header text = %q", blocks[0].Text.Text)
	}

	last := blocks[len(blocks)-1]
	if !strings.Contains(last.Text.Text, "fb_abc123") {
		t.Errorf("last block should contain id, got %q", last.Text.Text)
	}
}

func TestBuildBlocksWithUser(t *testing.T) {
	fb := Feedback{
		ID:          "fb_001",
		Title:       "Bug",
		Description: "Desc",
		UserName:    "Ada",
		UserEmail:   "ada@example.com",
	}
	blocks := buildBlocks(fb)

	found := false
	for _, b := range blocks {
		if b.Text != nil && strings.Contains(b.Text.Text, "Ada") && strings.Contains(b.Text.Text, "ada@example.com") {
			found = true
			break
		}
	}
	if !found {
		t.Error("expected user block with name and email")
	}
}

func TestBuildBlocksWithEnvironment(t *testing.T) {
	w := 1920
	h := 1080
	fb := Feedback{
		ID:          "fb_002",
		Title:       "Bug",
		Description: "Desc",
		Environment: feedback.Environment{
			URL:        "https://example.com/page",
			AppVersion: "1.2.3",
			Viewport:   &feedback.Viewport{Width: &w, Height: &h},
		},
	}
	blocks := buildBlocks(fb)

	found := false
	for _, b := range blocks {
		if b.Text != nil && strings.Contains(b.Text.Text, "1.2.3") {
			found = true
		}
	}
	if !found {
		t.Error("expected env block with app version")
	}
}

func TestBuildBlocksWithScreenshots(t *testing.T) {
	fb := Feedback{
		ID:          "fb_003",
		Title:       "Bug",
		Description: "Desc",
		Screenshots: []Screenshot{
			{Filename: "a.png", URL: "http://example.com/media/a.png"},
			{Filename: "b.png", URL: "http://example.com/media/b.png"},
		},
	}
	blocks := buildBlocks(fb)

	found := false
	for _, b := range blocks {
		if b.Text != nil && strings.Contains(b.Text.Text, "Screenshots") {
			found = true
			if !strings.Contains(b.Text.Text, "a.png") || !strings.Contains(b.Text.Text, "b.png") {
				t.Error("screenshot block missing filenames")
			}
		}
	}
	if !found {
		t.Error("expected screenshots block")
	}
}

func TestTruncate(t *testing.T) {
	tests := []struct {
		input  string
		max    int
		expect string
	}{
		{"hello", 10, "hello"},
		{"hello world", 5, "hell…"},
		{"a", 1, "a"},
		{"ab", 1, "a"},
	}
	for _, tc := range tests {
		got := truncate(tc.input, tc.max)
		if got != tc.expect {
			t.Errorf("truncate(%q, %d) = %q, want %q", tc.input, tc.max, got, tc.expect)
		}
	}
}

// --- MultiSink tests ---

type recordSink struct {
	called bool
	err    error
}

func (r *recordSink) Send(_ context.Context, _ Feedback) error {
	r.called = true
	return r.err
}

func TestMultiSinkFanOut(t *testing.T) {
	a := &recordSink{}
	b := &recordSink{}
	m := NewMultiSink(a, b)

	if err := m.Send(context.Background(), Feedback{ID: "fb_test"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !a.called || !b.called {
		t.Error("expected both sinks to be called")
	}
}

func TestMultiSinkPartialFailure(t *testing.T) {
	errBoom := errors.New("boom")
	a := &recordSink{}
	b := &recordSink{err: errBoom}
	c := &recordSink{}
	m := NewMultiSink(a, b, c)

	err := m.Send(context.Background(), Feedback{ID: "fb_test"})
	if err == nil {
		t.Fatal("expected error from failing sink")
	}
	if !errors.Is(err, errBoom) {
		t.Errorf("error = %v, want to wrap boom", err)
	}
	if !a.called || !c.called {
		t.Error("non-failing sinks should still be called")
	}
}

func TestMultiSinkAllFail(t *testing.T) {
	err1 := errors.New("one")
	err2 := errors.New("two")
	m := NewMultiSink(&recordSink{err: err1}, &recordSink{err: err2})

	err := m.Send(context.Background(), Feedback{ID: "fb_test"})
	if err == nil {
		t.Fatal("expected aggregated error")
	}
	if !errors.Is(err, err1) || !errors.Is(err, err2) {
		t.Errorf("expected both errors joined, got: %v", err)
	}
}

// --- Slack escaping tests ---

func TestEscapeSlack(t *testing.T) {
	tests := []struct {
		input, want string
	}{
		{"hello", "hello"},
		{"a<b>c", "a&lt;b&gt;c"},
		{"a & b", "a &amp; b"},
		{"<script>alert('xss')</script>", "&lt;script&gt;alert('xss')&lt;/script&gt;"},
		{"Tom & Jerry <3", "Tom &amp; Jerry &lt;3"},
	}
	for _, tc := range tests {
		got := escapeSlack(tc.input)
		if got != tc.want {
			t.Errorf("escapeSlack(%q) = %q, want %q", tc.input, got, tc.want)
		}
	}
}

func TestBuildBlocksEscapesUserContent(t *testing.T) {
	fb := Feedback{
		ID:          "fb_001",
		Title:       "<script>alert('xss')</script>",
		Description: "user & <admin> test",
		UserName:    "Evil <User>",
		Environment: feedback.Environment{
			AppVersion: "1.0 <beta>",
			URL:        "https://example.com?a=1&b=2",
			Extra:      map[string]string{"key<1>": "val&ue"},
		},
	}
	blocks := buildBlocks(fb)

	if strings.Contains(blocks[0].Text.Text, "<script>") {
		t.Error("title should have escaped angle brackets")
	}
	if strings.Contains(blocks[1].Text.Text, "<admin>") {
		t.Error("description should have escaped angle brackets")
	}
	for _, b := range blocks {
		if b.Text == nil {
			continue
		}
		if strings.Contains(b.Text.Text, "Evil <User>") {
			t.Error("user name should have escaped angle brackets")
		}
		if strings.Contains(b.Text.Text, "<beta>") {
			t.Error("env AppVersion should have escaped angle brackets")
		}
		if strings.Contains(b.Text.Text, "a=1&b=2") {
			t.Error("env URL ampersand should be escaped")
		}
		if strings.Contains(b.Text.Text, "key<1>") {
			t.Error("env Extra key should have escaped angle brackets")
		}
	}
}

// --- StdoutSink test ---

func TestStdoutSinkNoError(t *testing.T) {
	s := NewStdoutSink()
	if err := s.Send(context.Background(), Feedback{ID: "fb_test", Title: "t", Description: "d"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}
