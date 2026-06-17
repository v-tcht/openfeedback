.PHONY: build build-server build-frontend test test-server test-frontend \
       typecheck lint dev dev-server dev-frontend docker clean

# ── Build ─────────────────────────────────────────────────────────────────────

build: build-server build-frontend

build-server:
	cd server && go build -o openfeedback ./cmd/server

build-frontend:
	npm run build

# ── Test ──────────────────────────────────────────────────────────────────────

test: test-server test-frontend

test-server:
	cd server && go test -race -count=1 ./...

test-frontend:
	npm test --workspaces --if-present

# ── Typecheck ─────────────────────────────────────────────────────────────────

typecheck:
	npm run typecheck

# ── Lint ──────────────────────────────────────────────────────────────────────

lint: lint-server

lint-server:
	cd server && go vet ./...

# ── Dev ───────────────────────────────────────────────────────────────────────

dev-server:
	cd server && go run ./cmd/server

dev-frontend:
	npm run dev --workspace=packages/core

# ── Docker ────────────────────────────────────────────────────────────────────

docker:
	docker compose build

docker-up:
	docker compose up

docker-down:
	docker compose down

# ── Clean ─────────────────────────────────────────────────────────────────────

clean:
	rm -f server/openfeedback
	rm -rf packages/core/dist packages/react/dist
