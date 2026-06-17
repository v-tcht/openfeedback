package auth

import (
	"crypto/subtle"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"openfeedback/internal/httputil"
)

// Middleware enforces, in order: CORS / preflight, Origin allowlist, project-key
// auth (constant-time), and a per-IP rate limit. It is intended to wrap the
// feedback handler only; /health and /media are mounted without it.
type Middleware struct {
	projectKey     []byte
	allowedOrigins []string // "*" allows any origin
	allowAny       bool
	limiter        *rateLimiter
}

// New builds the middleware. ratePerMin is the number of requests allowed per IP
// per rolling minute.
func New(projectKey string, allowedOrigins []string, ratePerMin int) *Middleware {
	m := &Middleware{
		projectKey: []byte(projectKey),
		limiter:    newRateLimiter(ratePerMin, time.Minute),
	}
	for _, o := range allowedOrigins {
		o = strings.TrimSpace(o)
		if o == "" {
			continue
		}
		if o == "*" {
			m.allowAny = true
		}
		m.allowedOrigins = append(m.allowedOrigins, o)
	}
	return m
}

// Close stops background goroutines (rate limiter sweep). Call on shutdown.
func (m *Middleware) Close() {
	m.limiter.Close()
}

// Wrap returns next guarded by the middleware chain.
func (m *Middleware) Wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowed := m.originAllowed(origin)

		// CORS preflight: answer before auth so browsers can negotiate.
		if r.Method == http.MethodOptions {
			if !allowed {
				httputil.WriteError(w, http.StatusForbidden, "origin not allowed")
				return
			}
			m.setCORS(w, origin)
			w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Project-Key")
			w.WriteHeader(http.StatusNoContent)
			return
		}

		if !allowed {
			httputil.WriteError(w, http.StatusForbidden, "origin not allowed")
			return
		}
		m.setCORS(w, origin)

		if !m.keyValid(r.Header.Get("X-Project-Key")) {
			httputil.WriteError(w, http.StatusUnauthorized, "invalid or missing project key")
			return
		}

		if !m.limiter.allow(clientIP(r)) {
			httputil.WriteError(w, http.StatusTooManyRequests, "rate limit exceeded")
			return
		}

		next.ServeHTTP(w, r)
	})
}

func (m *Middleware) originAllowed(origin string) bool {
	if m.allowAny {
		return true
	}
	if origin == "" {
		// No Origin header (e.g. server-to-server, curl). Only permitted when the
		// allowlist is wildcard, which is handled above.
		return false
	}
	for _, o := range m.allowedOrigins {
		if o == origin {
			return true
		}
	}
	return false
}

func (m *Middleware) setCORS(w http.ResponseWriter, origin string) {
	w.Header().Add("Vary", "Origin")
	if m.allowAny {
		// Reflect the caller's origin when available so credentialed-style clients
		// still get a concrete value; fall back to "*".
		if origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}
		return
	}
	if origin != "" {
		w.Header().Set("Access-Control-Allow-Origin", origin)
	}
}

func (m *Middleware) keyValid(provided string) bool {
	// subtle.ConstantTimeCompare returns 1 only when lengths AND bytes match, so
	// no separate length check is needed (and it stays constant-time per length).
	return subtle.ConstantTimeCompare([]byte(provided), m.projectKey) == 1
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// rateLimiter is a fixed-window per-IP counter. Each IP gets `limit` requests per
// `window`; the window resets lazily on the first request after it elapses.
// A background goroutine periodically purges expired entries to prevent unbounded
// memory growth on long-running servers.
type rateLimiter struct {
	limit  int
	window time.Duration
	mu     sync.Mutex
	hits   map[string]*bucket
	stop   chan struct{}
}

type bucket struct {
	count int
	reset time.Time
}

func newRateLimiter(limit int, w time.Duration) *rateLimiter {
	rl := &rateLimiter{
		limit:  limit,
		window: w,
		hits:   make(map[string]*bucket),
		stop:   make(chan struct{}),
	}
	go rl.sweepLoop()
	return rl
}

// sweepLoop purges expired entries every 2x the window duration.
func (rl *rateLimiter) sweepLoop() {
	interval := rl.window * 2
	if interval < time.Minute {
		interval = time.Minute
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			rl.sweep()
		case <-rl.stop:
			return
		}
	}
}

func (rl *rateLimiter) sweep() {
	now := time.Now()
	rl.mu.Lock()
	defer rl.mu.Unlock()
	for ip, b := range rl.hits {
		if now.After(b.reset) {
			delete(rl.hits, ip)
		}
	}
}

// Close stops the background sweep goroutine.
func (rl *rateLimiter) Close() {
	select {
	case <-rl.stop:
	default:
		close(rl.stop)
	}
}

func (rl *rateLimiter) allow(ip string) bool {
	if rl.limit <= 0 {
		return true
	}
	now := time.Now()

	rl.mu.Lock()
	defer rl.mu.Unlock()

	b, ok := rl.hits[ip]
	if !ok || now.After(b.reset) {
		rl.hits[ip] = &bucket{count: 1, reset: now.Add(rl.window)}
		return true
	}
	if b.count >= rl.limit {
		return false
	}
	b.count++
	return true
}
