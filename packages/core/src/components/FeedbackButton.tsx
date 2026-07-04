/** @jsxImportSource preact */
import { useFeedbackStore, useStore } from '../store'
import { IconMessage } from '../icons'

/** Floating launcher button, shown when the widget is auto-mounted. */
export function FeedbackButton() {
  const store = useStore()
  // Re-render when config changes (e.g. after remote theme is fetched).
  useFeedbackStore((s) => s.configVersion)
  const label = store.config.theme?.buttonText ?? 'Feedback'
  return (
    <button type="button" class="of-launcher" aria-label={label} onClick={store.open}>
      <IconMessage />
      {label}
    </button>
  )
}
