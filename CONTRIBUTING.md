# Contributing to OpenFeedback

Thanks for your interest in contributing! This guide covers local setup, running
tests, and the conventions we follow.

## Prerequisites

- **Go 1.25+** (backend)
- **Node 20+** and **npm** (frontend packages)
- **Flutter 3.10+** (Flutter SDK package)
- **Docker** (optional, for running the full stack locally)

## Repository layout

```
server/              Go relay backend
packages/
  flutter/           Flutter feedback widget (pub.dev: openfeedback)
  core/              Preact widget (npm: @openfeedback/core)
  react/             React wrapper (npm: @openfeedback/react)
apps/
  dashboard/         Next.js admin dashboard
  extension/         Chrome extension (MV3)
```

The root `package.json` uses **npm workspaces** for the frontend packages.

## Local setup

```bash
git clone https://github.com/openfeedback/openfeedback.git
cd openfeedback
cp .env.example .env
npm ci
```

## Running the backend

```bash
make dev-server        # relay on :8080

# Or via Docker
make docker-up
```

Visit `http://localhost:8080/health` to verify it's running.

## Running tests

```bash
make test              # everything (Go + frontend)
make test-server       # Go only
make test-frontend     # Vitest (packages/core)
```

For the Flutter package:

```bash
cd packages/flutter
flutter test
```

## Linting

```bash
make lint              # go vet
make typecheck         # TypeScript
cd packages/flutter && flutter analyze
```

## Building

```bash
make build             # server binary + frontend bundles
make docker            # Docker image only
```

## Code style

- **Go**: standard `gofmt` formatting, `go vet` for static analysis.
- **TypeScript**: strict mode, no unused locals/params.
- **Dart**: follow `flutter_lints` rules.
- Keep comments focused on *why*, not *what*.

## Commit messages

Use concise imperative-mood messages:

```
add rate-limiter sweep goroutine to prevent memory leak
fix CORS header for wildcard origins with credentials
```

## Architecture decisions

- The Go backend has **zero external dependencies** (stdlib only).
- The widget uses **Preact** (not React) to minimise bundle size.
- The `Sink` and `BlobStore` interfaces are the extension points for new
  destinations (Slack, Discord, email, etc.).

## Opening a PR

1. Create a feature branch from `main`.
2. Make your changes, add tests, and run `make test`.
3. Push and open a pull request against `main`.
4. Describe what changed and why in the PR body.
