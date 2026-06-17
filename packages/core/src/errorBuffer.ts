import type { LogEntry } from './types'

// Ring buffer installed as a module side effect on first import. Captures the
// most recent console.error/warn calls plus uncaught errors and unhandled
// rejections so they can be attached to a feedback report as context.

const MAX_ENTRIES = 50
const buffer: LogEntry[] = []
let installed = false
let originalError: typeof console.error
let originalWarn: typeof console.warn
let errorHandler: ((event: ErrorEvent) => void) | null = null
let rejectionHandler: ((event: PromiseRejectionEvent) => void) | null = null

function push(entry: LogEntry) {
  buffer.push(entry)
  if (buffer.length > MAX_ENTRIES) buffer.shift()
}

function stringify(arg: unknown): string {
  if (arg instanceof Error) return arg.message
  if (typeof arg === 'string') return arg
  try {
    return JSON.stringify(arg)
  } catch {
    return String(arg)
  }
}

function install() {
  if (installed || typeof window === 'undefined') return
  installed = true

  originalError = console.error
  originalWarn = console.warn

  console.error = (...args: unknown[]) => {
    push({
      ts: Date.now(),
      level: 'error',
      message: args.map(stringify).join(' '),
      stack: args.find((a): a is Error => a instanceof Error)?.stack,
    })
    originalError.apply(console, args)
  }

  console.warn = (...args: unknown[]) => {
    push({
      ts: Date.now(),
      level: 'warn',
      message: args.map(stringify).join(' '),
    })
    originalWarn.apply(console, args)
  }

  errorHandler = (event: ErrorEvent) => {
    push({
      ts: Date.now(),
      level: 'unhandled',
      message: event.message || 'Uncaught error',
      stack: event.error instanceof Error ? event.error.stack : undefined,
    })
  }

  rejectionHandler = (event: PromiseRejectionEvent) => {
    push({
      ts: Date.now(),
      level: 'rejection',
      message: stringify(event.reason),
      stack: event.reason instanceof Error ? event.reason.stack : undefined,
    })
  }

  window.addEventListener('error', errorHandler)
  window.addEventListener('unhandledrejection', rejectionHandler)
}

install()

export function getRecentLogs(): LogEntry[] {
  return [...buffer]
}

export function clearRecentLogs() {
  buffer.length = 0
}

/** Restore original console methods and remove global listeners. Call this on
 * widget destroy so the host app's console is no longer patched. */
export function uninstallErrorBuffer() {
  if (!installed) return
  installed = false

  console.error = originalError
  console.warn = originalWarn

  if (errorHandler) {
    window.removeEventListener('error', errorHandler)
    errorHandler = null
  }
  if (rejectionHandler) {
    window.removeEventListener('unhandledrejection', rejectionHandler)
    rejectionHandler = null
  }

  buffer.length = 0
}
