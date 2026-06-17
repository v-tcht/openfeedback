package auth

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func okHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
}

func TestOriginAllowlistExact(t *testing.T) {
	m := New("testkey", []string{"https://app.example.com"}, 0)
	defer m.limiter.Close()

	tests := []struct {
		name       string
		origin     string
		wantStatus int
	}{
		{"allowed origin", "https://app.example.com", http.StatusOK},
		{"disallowed origin", "https://evil.com", http.StatusForbidden},
		{"empty origin", "", http.StatusForbidden},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/v1/feedback", nil)
			req.Header.Set("Origin", tc.origin)
			req.Header.Set("X-Project-Key", "testkey")
			rec := httptest.NewRecorder()
			m.Wrap(okHandler()).ServeHTTP(rec, req)
			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d", rec.Code, tc.wantStatus)
			}
		})
	}
}

func TestOriginAllowlistWildcard(t *testing.T) {
	m := New("testkey", []string{"*"}, 0)
	defer m.limiter.Close()

	req := httptest.NewRequest(http.MethodPost, "/v1/feedback", nil)
	req.Header.Set("Origin", "https://anything.example.com")
	req.Header.Set("X-Project-Key", "testkey")
	rec := httptest.NewRecorder()
	m.Wrap(okHandler()).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("wildcard should allow any origin, got %d", rec.Code)
	}
}

func TestCORSPreflight(t *testing.T) {
	m := New("testkey", []string{"https://app.example.com"}, 0)
	defer m.limiter.Close()

	req := httptest.NewRequest(http.MethodOptions, "/v1/feedback", nil)
	req.Header.Set("Origin", "https://app.example.com")
	rec := httptest.NewRecorder()
	m.Wrap(okHandler()).ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("preflight status = %d, want 204", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://app.example.com" {
		t.Errorf("ACAO = %q, want origin reflected", got)
	}
	if got := rec.Header().Get("Access-Control-Allow-Methods"); got == "" {
		t.Error("preflight missing Allow-Methods header")
	}
}

func TestCORSPreflightBlockedOrigin(t *testing.T) {
	m := New("testkey", []string{"https://app.example.com"}, 0)
	defer m.limiter.Close()

	req := httptest.NewRequest(http.MethodOptions, "/v1/feedback", nil)
	req.Header.Set("Origin", "https://evil.com")
	rec := httptest.NewRecorder()
	m.Wrap(okHandler()).ServeHTTP(rec, req)

	if rec.Code != http.StatusForbidden {
		t.Fatalf("preflight for blocked origin = %d, want 403", rec.Code)
	}
}

func TestInvalidProjectKey(t *testing.T) {
	m := New("correct-key", []string{"*"}, 0)
	defer m.limiter.Close()

	req := httptest.NewRequest(http.MethodPost, "/v1/feedback", nil)
	req.Header.Set("Origin", "https://app.example.com")
	req.Header.Set("X-Project-Key", "wrong-key")
	rec := httptest.NewRecorder()
	m.Wrap(okHandler()).ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("wrong key should return 401, got %d", rec.Code)
	}
}

func TestMissingProjectKey(t *testing.T) {
	m := New("correct-key", []string{"*"}, 0)
	defer m.limiter.Close()

	req := httptest.NewRequest(http.MethodPost, "/v1/feedback", nil)
	req.Header.Set("Origin", "https://app.example.com")
	rec := httptest.NewRecorder()
	m.Wrap(okHandler()).ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("missing key should return 401, got %d", rec.Code)
	}
}

func TestRateLimiting(t *testing.T) {
	m := New("testkey", []string{"*"}, 2)
	defer m.limiter.Close()

	for i := 0; i < 3; i++ {
		req := httptest.NewRequest(http.MethodPost, "/v1/feedback", nil)
		req.Header.Set("Origin", "https://app.example.com")
		req.Header.Set("X-Project-Key", "testkey")
		rec := httptest.NewRecorder()
		m.Wrap(okHandler()).ServeHTTP(rec, req)

		if i < 2 && rec.Code != http.StatusOK {
			t.Fatalf("request %d: status = %d, want 200", i, rec.Code)
		}
		if i == 2 && rec.Code != http.StatusTooManyRequests {
			t.Fatalf("request %d: status = %d, want 429", i, rec.Code)
		}
	}
}

func TestRateLimiterSweep(t *testing.T) {
	rl := newRateLimiter(1, 10*time.Millisecond)
	defer rl.Close()

	rl.allow("1.2.3.4")
	if rl.allow("1.2.3.4") {
		t.Fatal("second request should be denied")
	}

	time.Sleep(20 * time.Millisecond)
	rl.sweep()

	rl.mu.Lock()
	count := len(rl.hits)
	rl.mu.Unlock()
	if count != 0 {
		t.Fatalf("sweep should have purged expired entries, got %d", count)
	}

	if !rl.allow("1.2.3.4") {
		t.Fatal("should allow after window expiry")
	}
}
