# Contributing to OpenFeedback

Thanks for your interest in contributing! This guide covers local setup, running
tests, and the conventions we follow.

## Prerequisites

- **Go 1.22+** (backend)
- **Node 20+** and **npm** (frontend)
- **Docker** (optional, for running the full stack locally)

## Repository layout

```
server/           Go backend (single stdlib-only binary)
packages/core/    @openfeedback/core — Preact widget (Shadow DOM)
packages/react/   @openfeedback/react — thin React wrapper
examples/         Integration examples (script-tag, React)
```

The root `package.json` uses **npm workspaces** to manage both frontend
packages.

## Local setup

```bash
# Clone the repo
git clone https://github.com/openfeedback/openfeedback.git
cd openfeedback

# Copy the env template and fill in a project key
cp .env.example .env

# Install frontend dependencies
npm ci

# Build the frontend packages
npm run build
```

## Running the backend

```bash
# Directly (reads OPENFEEDBACK_* env vars from your shell environment).
# The server does NOT auto-load .env files; export vars first or use a tool
# like direnv / dotenv-cli:
#   export $(grep -v '^#' .env | xargs) && cd server && go run ./cmd/server
cd server && go run ./cmd/server

# Or via Make
make dev-server

# Or via Docker (docker-compose.yml reads .env automatically)
make docker-up
```

The server listens on `:8080` by default. Visit `http://localhost:8080/health`
to verify it's running.

## Running tests

```bash
# Everything
make test

# Backend only (Go)
make test-server

# Frontend only (Vitest)
make test-frontend

# Type-check the frontend
make typecheck
```

## Linting

```bash
# Go vet
make lint

# Typecheck (TS)
make typecheck
```

## Building

```bash
# Build both backend binary and frontend bundles
make build

# Docker image only
make docker
```

## Code style

- **Go**: standard `gofmt` formatting, `go vet` for static analysis.
- **TypeScript**: strict mode (`tsconfig.json`), no unused locals/params.
- Keep comments focused on *why*, not *what*.
- All new Go packages should include `_test.go` files.
- All new TypeScript modules should include `.test.ts` files.

## Commit messages

Use concise imperative-mood messages that focus on the *why*:

```
add rate-limiter sweep goroutine to prevent memory leak
fix CORS header for wildcard origins with credentials
```

## Architecture decisions

- The Go backend has **zero external dependencies** (stdlib only). Avoid adding
  third-party Go modules unless absolutely necessary.
- The widget uses **Preact** (not React) to minimise bundle size.
  `html-to-image` is the only heavy dependency and is lazy-loaded.
- The `Sink` and `BlobStore` interfaces are the extension points. To add a new
  destination (e.g. email, Google Sheets), implement `Sink` and wire it in
  `buildSink()` in `cmd/server/main.go`.

## Opening a PR

1. Create a feature branch from `main`.
2. Make your changes, add tests, and run `make test`.
3. Push and open a pull request against `main`.
4. Describe what changed and why in the PR body.
