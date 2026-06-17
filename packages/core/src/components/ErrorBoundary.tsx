/** @jsxImportSource preact */
import { Component, type ComponentChildren } from 'preact'

interface Props {
  children: ComponentChildren
}

interface State {
  error: Error | null
}

/**
 * Catches render errors in the widget tree and displays a minimal fallback
 * instead of unmounting the entire widget. This prevents a bug in (e.g.)
 * screenshot capture from crashing the host app's DOM.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('[OpenFeedback] widget error:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div class="of-error-boundary">
          <p>Something went wrong in the feedback widget.</p>
          <button type="button" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
