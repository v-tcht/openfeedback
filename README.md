# OpenFeedback

Lightweight, self-hostable in-app feedback widget and relay server.
Collects user feedback (text + screenshots) and forwards it to Slack, Discord, or any webhook.

## Packages

| Package | Registry | Install |
|---------|----------|---------|
| `openfeedback` | pub.dev | `flutter pub add openfeedback` |
| `@openfeedback/core` | npm | `npm i @openfeedback/core` (coming soon) |
| `@openfeedback/react` | npm | `npm i @openfeedback/react` (coming soon) |

## Quick start

```bash
cp .env.example .env   # set OPENFEEDBACK_PROJECT_KEY and optionally SLACK_WEBHOOK_URL
make deploy            # deploys to Cloud Run (requires gcloud CLI)
```

## Flutter SDK

```dart
import 'package:openfeedback/openfeedback.dart';

void main() {
  runApp(
    OpenFeedback(
      config: OpenFeedbackConfig(
        endpoint: 'https://your-relay.run.app',
        projectKey: 'your-project-key',
      ),
      child: MyApp(),
    ),
  );
}
```

The widget shows a floating feedback button. Tapping it opens a modal where users can submit a title, description, and optional screenshots. Device info is collected automatically.

## Self-hosted deploy

```bash
# Deploy to Cloud Run (scales to zero, CPU boost on cold start)
source .env && make deploy
```

Or run locally:

```bash
make dev-server   # relay on :8080
```

## Configuration

| Env var | Required | Default | Description |
|---|---|---|---|
| `OPENFEEDBACK_PROJECT_KEY` | yes | — | Key clients send as `X-Project-Key` header |
| `OPENFEEDBACK_ALLOWED_ORIGINS` | no | `*` | Comma-separated allowed origins |
| `OPENFEEDBACK_SLACK_WEBHOOK_URL` | no | — | Slack incoming webhook URL |
| `OPENFEEDBACK_PUBLIC_URL` | no | `localhost:8080` | Public URL for screenshot links |
| `OPENFEEDBACK_PORT` | no | `8080` | Listen port |
| `OPENFEEDBACK_RATE_LIMIT_PER_MIN` | no | `30` | Per-IP rate limit (0 to disable) |
| `OPENFEEDBACK_DATABASE_URL` | no | — | Postgres DSN (enables multi-project mode) |

## Development

```bash
make build             # build server + frontend packages
make test              # run all tests
make typecheck         # TypeScript type-check
make lint              # go vet
make dev-server        # run relay on :8080
make dev-frontend      # watch-build the widget (packages/core)
make dev-dashboard     # run dashboard on :3000
make deploy            # deploy to Cloud Run
make docker-up         # start everything via docker-compose
make clean             # remove build artifacts
```

## Project structure

```
server/              Go relay server
packages/
  flutter/           Flutter feedback widget (pub.dev: openfeedback)
  core/              Preact feedback widget (npm: @openfeedback/core)
  react/             React wrapper (npm: @openfeedback/react)
apps/
  dashboard/         Next.js admin dashboard
  extension/         Chrome extension (MV3)
```

## Releasing

### Automated (CI)

Push a semver tag to trigger the full release pipeline:

```bash
git tag v0.1.0
git push origin v0.1.0
```

This will:
1. Build and push the Docker image to GHCR
2. Publish the Flutter package to pub.dev
3. Create a GitHub release with auto-generated notes

### Manual

**Deploy backend to Cloud Run:**

```bash
source .env && make deploy
```

**Publish Flutter package to pub.dev:**

```bash
cd packages/flutter
dart pub publish
```

**Publish Docker image:**

```bash
cd server
docker build -t ghcr.io/openfeedback/openfeedback:latest .
docker push ghcr.io/openfeedback/openfeedback:latest
```

## License

[MIT](./LICENSE)
