// Public + internal types for @openfeedback/core.

/** A provider that can contribute extra canvas layers during screenshot
 * capture (e.g. a map/WebGL app re-adding compositing externally). Receives
 * the composite canvas; may draw onto it synchronously or asynchronously. */
export type CaptureProvider = (ctx: { canvas: HTMLCanvasElement }) => void | Promise<void>

// ---------------------------------------------------------------------------
// Form schema — dynamic form fields configured per project
// ---------------------------------------------------------------------------

export type FormFieldType = 'text' | 'textarea' | 'rating' | 'nps' | 'select' | 'boolean'

export interface FormField {
  id: string
  type: FormFieldType
  label: string
  required?: boolean
  options?: string[] // for 'select'
  min?: number       // for 'rating' / 'nps'
  max?: number
}

export interface FormSchema {
  title: string        // widget modal header, e.g. "How are we doing?"
  fields: FormField[]
  submitText?: string  // default: "Send"
}

// ---------------------------------------------------------------------------
// Page rules — controls which URLs the widget appears on
// ---------------------------------------------------------------------------

export interface PageRules {
  mode: 'all' | 'include' | 'exclude'
  patterns: string[]
}

// ---------------------------------------------------------------------------
// Visual theme — drives CSS variables on the widget
// ---------------------------------------------------------------------------

export interface WidgetTheme {
  primaryColor?: string                                          // hex, e.g. "#4f46e5"
  buttonText?: string                                            // e.g. "Share thoughts"
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
  shape?: 'pill' | 'square' | 'circle'
}

// ---------------------------------------------------------------------------
// Main config
// ---------------------------------------------------------------------------

export interface OpenFeedbackConfig {
  // --- SaaS mode (new) ---
  /** Hosted project ID from openfeedback.dev dashboard. When set, endpoint/projectKey are not needed. */
  projectId?: string
  /** Override the relay base URL (default: https://relay.openfeedback.dev). Useful for local dev. */
  relayUrl?: string

  // --- Self-hosted mode (legacy) ---
  /** Base URL of the feedback backend, e.g. https://feedback.myshop.com */
  endpoint?: string
  /** Publishable project key (pk_...). Sent as the X-Project-Key header. */
  projectKey?: string

  // --- Shared options ---
  /** Visual theme for the launcher button and modal accent. */
  theme?: WidgetTheme
  /** Dynamic form definition. Fetched from relay when projectId is set. */
  formSchema?: FormSchema
  /** Page targeting rules. Fetched from relay when projectId is set. */
  pageRules?: PageRules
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
  // SaaS mode: use projectId + relay endpoint
  projectId?: string
  relayUrl?: string
  // Legacy mode: use endpoint + projectKey
  endpoint?: string
  projectKey?: string
  // Form payload — either classic title/description or dynamic formData
  title?: string
  description?: string
  formData?: Record<string, unknown>
  userName?: string
  userEmail?: string
  environment: FeedbackEnvironment
  screenshots: File[]
}
