# @openfeedback/react

React wrapper for [OpenFeedback](https://github.com/openfeedback/openfeedback) — a lightweight, self-hostable in-app feedback widget.

It's a thin component over [`@openfeedback/core`](https://www.npmjs.com/package/@openfeedback/core): it creates the widget on mount, pushes prop changes through `configure`/`identify`, and tears it down on unmount.

## Install

```bash
npm install @openfeedback/react @openfeedback/core react
```

`react` (>=17) and `@openfeedback/core` are peer dependencies.

## Usage

Mount it once, near the root of your app:

```tsx
import { FeedbackWidget } from "@openfeedback/react";

export default function App() {
  return (
    <>
      <YourApp />
      <FeedbackWidget
        endpoint="https://feedback.example.com"
        projectKey="pk_live_xxx"
        user={{ name: "Ada Lovelace", email: "ada@example.com" }}
      />
    </>
  );
}
```

The component renders `null`; the widget mounts itself into a Shadow DOM root managed by the core package, so it won't inherit or pollute your app's styles.

## Props

`FeedbackWidgetProps` mirrors `OpenFeedbackConfig` from `@openfeedback/core`, minus `autoMount` (forced on internally):

| Prop                | Type                 | Notes                                            |
| ------------------- | -------------------- | ------------------------------------------------ |
| `endpoint`          | `string`             | Backend base URL. Required.                      |
| `projectKey`        | `string`             | Publishable project key. Required.               |
| `user`              | `{ name?, email? }`  | Re-applied via `identify` when it changes.       |
| `appVersion`        | `string`             | Attached to feedback environment.                |
| `appCommit`         | `string`             | Attached to feedback environment.                |
| `enableScreenshot`  | `boolean`            | Enable screenshot capture.                       |
| `enableLogs`        | `boolean`            | Enable console-log capture.                      |
| `captureProviders`  | `CaptureProvider[]`  | Extra environment capture providers.             |

Changing `endpoint` or `projectKey` recreates the widget; other props are applied in place via `configure`.
