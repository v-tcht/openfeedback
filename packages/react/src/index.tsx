import { useEffect, useRef } from "react";
import {
  createFeedbackWidget,
  type OpenFeedbackConfig,
} from "@openfeedback/core";

/**
 * The control handle returned by `createFeedbackWidget`. Derived from the
 * core factory's return type so it stays in sync without importing a
 * named-type export that core may or may not expose.
 */
type FeedbackWidgetHandle = ReturnType<typeof createFeedbackWidget>;

/**
 * Props for {@link FeedbackWidget}. Mirror of `OpenFeedbackConfig` from
 * `@openfeedback/core`. `autoMount` is forced on internally so the widget
 * lifecycle follows the React component lifecycle — passing it has no effect.
 */
export type FeedbackWidgetProps = Omit<OpenFeedbackConfig, "autoMount">;

/**
 * Thin React wrapper around `@openfeedback/core`.
 *
 * Mount it once, near the root of your app. It renders nothing — the widget
 * mounts itself into a Shadow DOM root managed by the core package.
 *
 * @example
 * ```tsx
 * import { FeedbackWidget } from "@openfeedback/react";
 *
 * export default function App() {
 *   return (
 *     <>
 *       <YourApp />
 *       <FeedbackWidget
 *         endpoint="https://feedback.example.com"
 *         projectKey="pk_live_xxx"
 *         user={{ name: "Ada Lovelace", email: "ada@example.com" }}
 *       />
 *     </>
 *   );
 * }
 * ```
 *
 * Open the widget programmatically by holding a ref to the core handle, or by
 * wiring your own button to a captured handle (see `onReady`-style patterns in
 * the docs). For most apps, the built-in launcher button is enough.
 */
export function FeedbackWidget(props: FeedbackWidgetProps): null {
  const {
    endpoint,
    projectKey,
    user,
    appVersion,
    appCommit,
    enableScreenshot,
    enableLogs,
    captureProviders,
  } = props;

  const widgetRef = useRef<FeedbackWidgetHandle | null>(null);

  // Create / destroy the widget across the component lifecycle. Recreated only
  // when the identity-defining props (endpoint, projectKey) change.
  useEffect(() => {
    const widget = createFeedbackWidget({
      endpoint,
      projectKey,
      user,
      appVersion,
      appCommit,
      enableScreenshot,
      enableLogs,
      captureProviders,
      autoMount: true,
    });
    widgetRef.current = widget;

    return () => {
      widget.destroy();
      widgetRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, projectKey]);

  // Push non-identity config changes through `configure` without re-creating.
  useEffect(() => {
    widgetRef.current?.configure({
      appVersion,
      appCommit,
      enableScreenshot,
      enableLogs,
      captureProviders,
    });
  }, [appVersion, appCommit, enableScreenshot, enableLogs, captureProviders]);

  // Re-identify the user on change.
  useEffect(() => {
    if (user) {
      widgetRef.current?.identify(user);
    }
  }, [user]);

  return null;
}

export type { OpenFeedbackConfig } from "@openfeedback/core";
