import { render } from 'preact'
import { App } from './components/App'
import { FeedbackStore } from './store'
import { STYLES } from './styles'
// Importing errorBuffer installs the console/window error capture as a side
// effect (gated internally on a window check).
import { uninstallErrorBuffer } from './errorBuffer'
import type { FeedbackWidget, OpenFeedbackConfig } from './types'

export type {
  OpenFeedbackConfig,
  FeedbackWidget,
  CaptureProvider,
  FeedbackEnvironment,
  FeedbackIssue,
} from './types'

/**
 * Create a feedback widget: mounts a host element with an open shadow root,
 * injects the scoped CSS, and renders the Preact app into the shadow tree so
 * host-app styles can never collide with the widget (and vice versa).
 */
export function createFeedbackWidget(config: OpenFeedbackConfig): FeedbackWidget {
  const store = new FeedbackStore({ ...config })

  const host = document.createElement('div')
  host.setAttribute('data-openfeedback-host', '')
  // The host itself is excluded from captured screenshots so the widget never
  // appears in its own screenshot.
  host.setAttribute('data-openfeedback-capture-ignore', 'true')
  document.body.appendChild(host)

  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = STYLES
  shadow.appendChild(style)

  const mount = document.createElement('div')
  shadow.appendChild(mount)
  render(<App store={store} />, mount)

  let destroyed = false

  return {
    open() {
      if (!destroyed) store.open()
    },
    close() {
      if (!destroyed) store.close()
    },
    identify(user) {
      if (!destroyed) store.setConfig({ user })
    },
    configure(patch) {
      if (!destroyed) store.setConfig(patch)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      render(null, mount)
      store.revokeAll()
      uninstallErrorBuffer()
      host.remove()
    },
  }
}
