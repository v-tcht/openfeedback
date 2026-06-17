# OpenFeedback

Self-hostable in-app feedback widget. Users send feedback — with optional
screenshots and console logs — straight to your Slack. One container, no
database.

## 1. Deploy the backend

```bash
docker run -d -p 8080:8080 \
  -e OPENFEEDBACK_PROJECT_KEY="$(openssl rand -hex 32)" \
  -e OPENFEEDBACK_ALLOWED_ORIGINS="https://your-site.example.com" \
  -e OPENFEEDBACK_SLACK_WEBHOOK_URL="https://hooks.slack.com/services/XXX/YYY/ZZZ" \
  -e OPENFEEDBACK_PUBLIC_URL="https://feedback.example.com" \
  ghcr.io/openfeedback/openfeedback:latest
```

Or on **Google Cloud Run** (free tier, managed TLS, no server to maintain):

```bash
gcloud run deploy openfeedback \
  --image ghcr.io/openfeedback/openfeedback:latest \
  --port 8080 --allow-unauthenticated \
  --set-env-vars "OPENFEEDBACK_PROJECT_KEY=$(openssl rand -hex 32)" \
  --set-env-vars "OPENFEEDBACK_ALLOWED_ORIGINS=https://your-site.example.com" \
  --set-env-vars "OPENFEEDBACK_SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ"
```

`OPENFEEDBACK_PUBLIC_URL` is set automatically by Cloud Run.

## 2. Add the widget

### Script tag (any website)

```html
<script>
  (function (w, d, s, u) {
    w.OpenFeedback =
      w.OpenFeedback ||
      function () {
        (w.OpenFeedback.q = w.OpenFeedback.q || []).push(arguments);
      };
    var f = d.createElement(s);
    f.async = true;
    f.type = "module";
    f.src = u;
    var g = d.getElementsByTagName(s)[0];
    g.parentNode.insertBefore(f, g);
  })(
    window,
    document,
    "script",
    "https://cdn.jsdelivr.net/npm/@openfeedback/core@1/dist/loader.js"
  );

  OpenFeedback("init", {
    endpoint: "https://feedback.example.com",
    projectKey: "pk_live_xxx",
  });
</script>
```

### React

```bash
npm install @openfeedback/react @openfeedback/core
```

```tsx
import { FeedbackWidget } from "@openfeedback/react";

<FeedbackWidget
  endpoint="https://feedback.example.com"
  projectKey="pk_live_xxx"
  user={{ name: "Ada Lovelace", email: "ada@example.com" }}
/>;
```

## Configuration

### Backend (env vars)

| Env var                            | Required | Default         | Description                                          |
| ---------------------------------- | -------- | --------------- | ---------------------------------------------------- |
| `OPENFEEDBACK_PROJECT_KEY`         | yes      | —               | Key clients send as `X-Project-Key` header.          |
| `OPENFEEDBACK_ALLOWED_ORIGINS`     | yes      | —               | Comma-separated origins (`*` for dev only).          |
| `OPENFEEDBACK_SLACK_WEBHOOK_URL`   | no       | —               | Slack webhook. Without it, feedback goes to stdout.  |
| `OPENFEEDBACK_PUBLIC_URL`          | no       | `localhost:8080` | Public URL for screenshot links.                     |
| `OPENFEEDBACK_MEDIA_DIR`           | no       | `./data/media`   | Screenshot storage path.                             |
| `OPENFEEDBACK_PORT`                | no       | `8080`           | Listen port.                                         |
| `OPENFEEDBACK_RATE_LIMIT_PER_MIN`  | no       | `30`             | Per-IP rate limit (`0` to disable).                  |
| `OPENFEEDBACK_LOG_LEVEL`           | no       | `info`           | `debug` / `info` / `warn` / `error`.                 |

### Widget

| Option             | Required | Description                                              |
| ------------------ | -------- | -------------------------------------------------------- |
| `endpoint`         | yes      | Backend URL.                                             |
| `projectKey`       | yes      | Must match `OPENFEEDBACK_PROJECT_KEY`.                   |
| `user`             | no       | `{ name?, email? }` — pre-fill reporter identity.       |
| `enableScreenshot` | no       | Allow screenshot capture (default `true`).               |
| `enableLogs`       | no       | Capture console errors as context (default `true`).      |

## How it works

The widget sends a `POST /v1/feedback` multipart request to your backend.
The backend validates the project key and origin, stores screenshots on disk,
and forwards everything to Slack. That's it.

The project key is **publishable** (it ships in your frontend). Abuse is
prevented by the origin allowlist and rate limiting, not by key secrecy.

## Reference

- [OpenAPI spec](./openapi.yaml)
- [Local testing & deployment guide](./examples/LOCAL_TESTING.md)
- [Contributing](./CONTRIBUTING.md)

## License

[MIT](./LICENSE)
