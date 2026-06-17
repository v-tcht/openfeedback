/** @jsxImportSource preact */
import { useStore } from '../store'
import { IconMessage } from '../icons'

/** Floating launcher button, shown when the widget is auto-mounted. */
export function FeedbackButton() {
  const store = useStore()
  return (
    <button type="button" class="of-launcher" aria-label="Send feedback" onClick={store.open}>
      <IconMessage />
      Feedback
    </button>
  )
}
