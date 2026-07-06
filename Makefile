.PHONY: build build-server build-frontend test test-server test-frontend \
       typecheck lint dev dev-server dev-frontend docker clean deploy

# ── Build ─────────────────────────────────────────────────────────────────────

build: build-server build-frontend

build-server:
	cd server && go build -o openfeedback ./cmd/server

build-frontend:
	npm run build --workspace=packages/core --workspace=packages/react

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

dev-server: # relay :8080
	cd server && go run ./cmd/server

dev-frontend: # widget watcher (packages/core)
	npm run dev --workspace=packages/core

dev-dashboard: # dashboard :3000
	cd apps/dashboard && npm run dev

dev-local-html: # test.html
	python3 -m http.server 8081

# ── Docker ────────────────────────────────────────────────────────────────────

docker:
	docker compose build

docker-up:
	docker compose up

docker-down:
	docker compose down

# ── Deploy ────────────────────────────────────────────────────────────────────

GCP_REGION ?= europe-west1

deploy:
	gcloud run deploy openfeedback \
		--source ./server \
		--region $(GCP_REGION) \
		--port 8080 \
		--allow-unauthenticated \
		--min-instances 0 \
		--max-instances 10 \
		--cpu-boost \
		--set-env-vars "OPENFEEDBACK_PROJECT_KEY=$(OPENFEEDBACK_PROJECT_KEY),OPENFEEDBACK_ALLOWED_ORIGINS=*,OPENFEEDBACK_SLACK_WEBHOOK_URL=$(OPENFEEDBACK_SLACK_WEBHOOK_URL)"

# ── Clean ─────────────────────────────────────────────────────────────────────

clean:
	rm -f server/openfeedback
	rm -rf packages/core/dist packages/react/dist
