import { createFeedbackWidget } from './index'
import type { FeedbackWidget, OpenFeedbackConfig } from './types'

// IIFE entry for the <script> snippet. The host page defines a stub:
//
//   window.OpenFeedback = function () {
//     (window.OpenFeedback.q = window.OpenFeedback.q || []).push(arguments)
//   }
//   OpenFeedback('init', { endpoint, projectKey })
//   OpenFeedback('open')
//
// Once this script loads (async), it replaces the stub with a real dispatcher
// and replays anything queued, in order.

type Command = 'init' | 'open' | 'close' | 'identify' | 'configure' | 'destroy'

interface Dispatcher {
  (cmd: Command, payload?: unknown): void
  q?: IArguments[]
}

declare global {
  interface Window {
    OpenFeedback?: Dispatcher
    __openfeedbackLoaded?: boolean
  }
}

function install() {
  // Idempotent: a second copy of the loader must be a no-op.
  if (window.__openfeedbackLoaded) return
  window.__openfeedbackLoaded = true

  let widget: FeedbackWidget | null = null

  const dispatch: Dispatcher = (cmd: Command, payload?: unknown) => {
    switch (cmd) {
      case 'init':
        if (!widget) {
          widget = createFeedbackWidget(payload as OpenFeedbackConfig)
        } else {
          // Re-init with a new config just patches the existing widget.
          widget.configure(payload as Partial<OpenFeedbackConfig>)
        }
        break
      case 'open':
        widget?.open()
        break
      case 'close':
        widget?.close()
        break
      case 'identify':
        widget?.identify(payload as { name?: string; email?: string })
        break
      case 'configure':
        widget?.configure(payload as Partial<OpenFeedbackConfig>)
        break
      case 'destroy':
        widget?.destroy()
        widget = null
        break
      default:
        // Unknown command — ignore.
        break
    }
  }

  // Grab anything the stub queued before this script ran.
  const existing = window.OpenFeedback
  const queue = existing?.q ?? []

  // Replace the stub with the real dispatcher.
  window.OpenFeedback = dispatch

  // Drain the queue in order. Each entry is the original `arguments` object.
  for (const args of queue) {
    const [cmd, payload] = Array.from(args) as [Command, unknown]
    dispatch(cmd, payload)
  }
}

install()
