/** @jsxImportSource preact */
import { StoreContext, useFeedbackStore, useStore, type FeedbackStore } from '../store'
import { ErrorBoundary } from './ErrorBoundary'
import { FeedbackButton } from './FeedbackButton'
import { FeedbackModal } from './FeedbackModal'

interface Props {
  store: FeedbackStore
}

/** Root rendered into the shadow root. Wires the store into context and shows
 * the launcher (when auto-mounted) plus the modal. */
export function App({ store }: Props) {
  return (
    <StoreContext.Provider value={store}>
      <ErrorBoundary>
        <Root />
      </ErrorBoundary>
    </StoreContext.Provider>
  )
}

function Root() {
  return (
    <div class="of-root">
      <Launcher />
      <FeedbackModal />
    </div>
  )
}

function Launcher() {
  const store = useStore()
  const isOpen = useFeedbackStore((s) => s.isOpen)
  // Subscribe to configVersion so a `configure({ autoMount })` re-renders this.
  useFeedbackStore((s) => s.configVersion)
  const autoMount = store.config.autoMount !== false
  // The launcher is hidden while the modal is open to avoid overlap.
  return autoMount && !isOpen ? <FeedbackButton /> : null
}
