import { createContext } from 'preact'
import { useContext, useEffect, useState } from 'preact/hooks'
import { MAX_SCREENSHOTS, MAX_TOTAL_BYTES } from './limits'
import type {
  FeedbackDraft,
  FeedbackEnvironment,
  FeedbackIdentity,
  FeedbackIssue,
  FeedbackScreenshot,
  FeedbackStatus,
  OpenFeedbackConfig,
} from './types'

export type AddScreenshotResult = 'ok' | 'too-many' | 'total-too-big'

interface State {
  isOpen: boolean
  status: FeedbackStatus
  draft: FeedbackDraft
  formValues: Record<string, unknown> // dynamic field values when FormSchema is active
  screenshots: FeedbackScreenshot[]
  // Snapshot of environment + identity, captured once when the form opens so the
  // preview stays stable and submit sends the same values the user reviewed.
  environment: FeedbackEnvironment | null
  identity: FeedbackIdentity | null
  lastIssue: FeedbackIssue | null
  errorMessage: string | null
  // Bumped whenever config changes so subscribers reading config re-render.
  configVersion: number
}

const EMPTY_DRAFT: FeedbackDraft = { title: '', description: '' }

function genId() {
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function makeScreenshot(file: File): FeedbackScreenshot {
  return { id: genId(), file, previewUrl: URL.createObjectURL(file) }
}

/**
 * Tiny external store with a subscribe/getState API, mirroring the Zustand
 * surface the React version used but with zero dependencies. Lives outside the
 * Preact tree so the imperative widget handle (open/close/identify/...) can
 * drive it directly. Components subscribe via `useFeedbackStore`.
 */
export class FeedbackStore {
  private state: State = {
    isOpen: false,
    status: 'idle',
    draft: { ...EMPTY_DRAFT },
    formValues: {},
    screenshots: [],
    environment: null,
    identity: null,
    lastIssue: null,
    errorMessage: null,
    configVersion: 0,
  }
  private listeners = new Set<() => void>()

  // Config is held on the store so components and capture/submit can read the
  // latest values; updated via the widget's `configure`.
  config: OpenFeedbackConfig

  constructor(config: OpenFeedbackConfig) {
    this.config = config
  }

  getState(): State {
    return this.state
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
  }

  setConfig(patch: Partial<OpenFeedbackConfig>) {
    this.config = { ...this.config, ...patch }
    const next: Partial<State> = { configVersion: this.state.configVersion + 1 }
    // Keep the snapshot identity in sync when identifying while open.
    if (patch.user) {
      next.identity = {
        userName: patch.user.name || undefined,
        userEmail: patch.user.email || undefined,
      }
    }
    this.set(next)
  }

  open = () => this.set({ isOpen: true, status: 'idle', errorMessage: null })

  close = () => {
    this.state.screenshots.forEach((s) => URL.revokeObjectURL(s.previewUrl))
    this.set({
      isOpen: false,
      status: 'idle',
      draft: { ...EMPTY_DRAFT },
      formValues: {},
      screenshots: [],
      environment: null,
      identity: null,
      errorMessage: null,
    })
  }

  setFormValue = (fieldId: string, value: unknown) =>
    this.set({ formValues: { ...this.state.formValues, [fieldId]: value } })

  setDraft = (patch: Partial<FeedbackDraft>) =>
    this.set({ draft: { ...this.state.draft, ...patch } })

  captureSnapshot = (environment: FeedbackEnvironment, identity: FeedbackIdentity) =>
    this.set({ environment, identity })

  // Enforces the server caps centrally so both capture and file-upload paths
  // are covered. Returns why an add was rejected so the UI can show the right message.
  addScreenshot = (file: File): AddScreenshotResult => {
    const current = this.state.screenshots
    if (current.length >= MAX_SCREENSHOTS) return 'too-many'
    const currentBytes = current.reduce((sum, shot) => sum + shot.file.size, 0)
    if (currentBytes + file.size > MAX_TOTAL_BYTES) return 'total-too-big'
    this.set({ screenshots: [...current, makeScreenshot(file)] })
    return 'ok'
  }

  replaceScreenshot = (id: string, file: File) =>
    this.set({
      screenshots: this.state.screenshots.map((shot) => {
        if (shot.id !== id) return shot
        URL.revokeObjectURL(shot.previewUrl)
        return { id, file, previewUrl: URL.createObjectURL(file) }
      }),
    })

  removeScreenshot = (id: string) => {
    const target = this.state.screenshots.find((shot) => shot.id === id)
    if (target) URL.revokeObjectURL(target.previewUrl)
    this.set({ screenshots: this.state.screenshots.filter((shot) => shot.id !== id) })
  }

  setStatus = (status: FeedbackStatus) => this.set({ status })

  setError = (errorMessage: string | null) =>
    this.set({ errorMessage, status: errorMessage ? 'error' : 'idle' })

  setLastIssue = (lastIssue: FeedbackIssue) => this.set({ lastIssue, status: 'success' })

  /** Revoke every outstanding blob URL — called on widget destroy. */
  revokeAll() {
    this.state.screenshots.forEach((s) => URL.revokeObjectURL(s.previewUrl))
  }
}

export const StoreContext = createContext<FeedbackStore | null>(null)

/** Subscribe a component to a slice of store state; re-renders on change. */
export function useFeedbackStore<T>(selector: (s: State) => T): T {
  const store = useContext(StoreContext)
  if (!store) throw new Error('FeedbackStore missing from context')
  const [value, setValue] = useState(() => selector(store.getState()))
  useEffect(() => {
    const update = () => setValue(() => selector(store.getState()))
    update()
    return store.subscribe(update)
    // selector is recreated each render; we intentionally only re-subscribe on store.
    // eslint-disable-next-line
  }, [store])
  return value
}

/** Access the store instance directly (for actions). */
export function useStore(): FeedbackStore {
  const store = useContext(StoreContext)
  if (!store) throw new Error('FeedbackStore missing from context')
  return store
}
