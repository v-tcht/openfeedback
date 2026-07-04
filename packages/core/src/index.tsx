import { render } from 'preact'
import { App } from './components/App'
import { FeedbackStore } from './store'
import { STYLES } from './styles'
import { uninstallErrorBuffer } from './errorBuffer'
import type { FeedbackWidget, OpenFeedbackConfig, WidgetTheme, FormSchema, PageRules } from './types'

export type {
  OpenFeedbackConfig,
  FeedbackWidget,
  CaptureProvider,
  FeedbackEnvironment,
  FeedbackIssue,
  FormSchema,
  FormField,
  WidgetTheme,
  PageRules,
} from './types'

const DEFAULT_RELAY = 'https://relay.openfeedback.dev'

function matchesPattern(pathname: string, pattern: string): boolean {
  if (pattern === '*') return true
  if (!pattern.includes('*')) return pathname === pattern
  const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$')
  return re.test(pathname)
}

function shouldShowOnPage(rules: PageRules | undefined): boolean {
  if (!rules || rules.mode === 'all') return true
  const pathname = window.location.pathname
  const matches = (rules.patterns ?? []).some((p) => matchesPattern(pathname, p))
  return rules.mode === 'include' ? matches : !matches
}

/**
 * Create a feedback widget: mounts a host element with an open shadow root,
 * injects the scoped CSS, and renders the Preact app into the shadow tree so
 * host-app styles can never collide with the widget (and vice versa).
 */
export function createFeedbackWidget(config: OpenFeedbackConfig): FeedbackWidget {
  const store = new FeedbackStore({ ...config })

  const host = document.createElement('div')
  host.setAttribute('data-openfeedback-host', '')
  host.setAttribute('data-openfeedback-capture-ignore', 'true')
  document.body.appendChild(host)

  const shadow = host.attachShadow({ mode: 'open' })
  const baseStyle = document.createElement('style')
  baseStyle.textContent = STYLES
  shadow.appendChild(baseStyle)

  // Theme style element — updated after remote config fetch.
  const themeStyle = document.createElement('style')
  shadow.appendChild(themeStyle)

  const mount = document.createElement('div')
  shadow.appendChild(mount)
  render(<App store={store} />, mount)

  // Apply theme CSS variables to the shadow :host.
  function applyTheme(theme: WidgetTheme | undefined) {
    if (!theme) { themeStyle.textContent = ''; return }
    const rules: string[] = []
    if (theme.primaryColor) {
      rules.push(`--of-primary: ${theme.primaryColor};`)
      // Darken by ~10% for hover (simple approach: use opacity mix)
      rules.push(`--of-primary-hover: color-mix(in srgb, ${theme.primaryColor} 85%, #000);`)
    }
    if (theme.shape === 'square') rules.push('--of-launcher-radius: 8px;')
    else if (theme.shape === 'circle') rules.push('--of-launcher-radius: 50%;')
    else rules.push('--of-launcher-radius: 999px;') // pill (default)

    const pos = theme.position ?? 'bottom-right'
    rules.push(
      `--of-launcher-bottom: ${pos.startsWith('bottom') ? '20px' : 'auto'};`,
      `--of-launcher-top: ${pos.startsWith('top') ? '20px' : 'auto'};`,
      `--of-launcher-right: ${pos.endsWith('right') ? '20px' : 'auto'};`,
      `--of-launcher-left: ${pos.endsWith('left') ? '20px' : 'auto'};`,
    )
    themeStyle.textContent = `:host { ${rules.join(' ')} }`
  }

  // Apply any theme provided inline at construction time.
  applyTheme(config.theme)

  let destroyed = false

  function teardown() {
    if (destroyed) return
    destroyed = true
    render(null, mount)
    store.revokeAll()
    uninstallErrorBuffer()
    host.remove()
  }

  // If projectId is set, fetch remote config from relay and apply theme/formSchema/enabled/pageRules.
  if (config.projectId) {
    const relay = config.relayUrl ?? DEFAULT_RELAY
    fetch(`${relay}/v1/projects/${config.projectId}/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((remote: { theme?: WidgetTheme; formSchema?: FormSchema; enabled?: boolean; pageRules?: PageRules } | null) => {
        if (!remote) return
        if (remote.enabled === false) { teardown(); return }
        if (!shouldShowOnPage(remote.pageRules)) { teardown(); return }
        const { isOpen, formValues } = store.getState()
        const isDirty = isOpen || Object.keys(formValues).length > 0
        const patch: Partial<OpenFeedbackConfig> = {}
        if (remote.theme && !config.theme) patch.theme = remote.theme
        if (remote.formSchema && !config.formSchema && !isDirty) patch.formSchema = remote.formSchema
        if (Object.keys(patch).length > 0) {
          store.setConfig(patch)
          if (patch.theme) applyTheme(patch.theme)
        }
      })
      .catch(() => {/* config fetch failing is non-fatal */})
  }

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
      if (!destroyed) {
        store.setConfig(patch)
        if (patch.theme) applyTheme(patch.theme)
      }
    },
    destroy: teardown,
  }
}
