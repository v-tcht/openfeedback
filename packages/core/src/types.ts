// Public + internal types for @openfeedback/core.

/** A provider that can contribute extra canvas layers during screenshot
 * capture (e.g. a map/WebGL app re-adding compositing externally). Receives
 * the composite canvas; may draw onto it synchronously or asynchronously. */
export type CaptureProvider = (ctx: { canvas: HTMLCanvasElement }) => void | Promise<void>

export interface OpenFeedbackConfig {
  /** Base URL of the feedback backend, e.g. https://feedback.myshop.com */
  endpoint: string
  /** Publishable project key (pk_...). Sent as the X-Project-Key header. */
  projectKey: string
  /** Pre-fill the reporter identity. */
  user?: { name?: string; email?: string }
  /** Optional build markers attached to every report. */
  appVersion?: string
  appCommit?: string
  /** Render the floating launcher button. Default: true. */
  autoMount?: boolean
  /** Allow the user to capture page screenshots. Default: true. */
  enableScreenshot?: boolean
  /** Capture recent console/window errors as context. Default: true. */
  enableLogs?: boolean
  /** Extra canvas layers contributed during screenshot capture. */
  captureProviders?: CaptureProvider[]
}

/** Imperative handle returned by `createFeedbackWidget`. */
export interface FeedbackWidget {
  open(): void
  close(): void
  identify(user: { name?: string; email?: string }): void
  configure(patch: Partial<OpenFeedbackConfig>): void
  destroy(): void
}

export interface FeedbackEnvironment {
  user_agent?: string
  url?: string
  route?: string
  app_version?: string
  app_commit_sha?: string
  viewport?: {
    width: number
    height: number
    device_pixel_ratio?: number
  }
  screen?: {
    width: number
    height: number
  }
  extra?: Record<string, string>
}

export interface FeedbackScreenshot {
  id: string
  file: File
  previewUrl: string
}

export interface FeedbackDraft {
  title: string
  description: string
}

export interface FeedbackIdentity {
  userName?: string
  userEmail?: string
}

export type FeedbackStatus = 'idle' | 'submitting' | 'success' | 'error'

export interface FeedbackIssue {
  id: string
  screenshots: string[]
}

export interface LogEntry {
  ts: number
  level: 'error' | 'warn' | 'unhandled' | 'rejection'
  message: string
  stack?: string
}

export interface FeedbackSubmitArgs {
  endpoint: string
  projectKey: string
  title: string
  description: string
  userName?: string
  userEmail?: string
  environment: FeedbackEnvironment
  screenshots: File[]
}
