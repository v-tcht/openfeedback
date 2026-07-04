# OpenFeedback

Lightweight, self-hostable in-app feedback widget and relay server.
Collects user feedback (text + screenshots) and forwards it to Slack, Discord, or any webhook.

## Quick start

```bash
cp .env.example .env   # edit with your webhook URL
make build
make docker-up         # or: cd server && ./openfeedback
```

The relay starts on `http://localhost:8080`.

## Widget installation

**Script tag:**

```html
<script>
  (function (w, d, s, u) {
    w.OpenFeedback = w.OpenFeedback || function () {
      (w.OpenFeedback.q = w.OpenFeedback.q || []).push(arguments);
    };
    var f = d.createElement(s); f.async = true; f.type = 'module'; f.src = u;
    d.head.appendChild(f);
  })(window, document, 'script',
    'https://cdn.jsdelivr.net/npm/@openfeedback/core@latest/dist/loader.js');

  OpenFeedback('init', {
    endpoint: 'https://feedback.example.com',
    projectKey: 'your-project-key',
  });
</script>
```

**npm:**

```bash
npm install @openfeedback/core
```

```ts
import { createFeedbackWidget } from '@openfeedback/core'

createFeedbackWidget({
  endpoint: 'https://feedback.example.com',
  projectKey: 'your-project-key',
})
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
make docker-up         # start everything via docker-compose
make clean             # remove build artifacts
```

## Project structure

```
server/          Go relay server
packages/
  core/          Preact feedback widget (npm: @openfeedback/core)
  react/         React wrapper (npm: @openfeedback/react)
apps/
  dashboard/     Next.js admin dashboard
  extension/     Chrome extension (MV3)
```

## License

[MIT](./LICENSE)
