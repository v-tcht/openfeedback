/** @jsxImportSource preact */
import { useEffect, useRef } from 'preact/hooks'
import { CAPTURE_IGNORE_ATTR } from '../captureScreenshot'
import { FeedbackForm } from './FeedbackForm'
import { SuccessScreen } from './SuccessScreen'
import { useFeedbackStore, useStore } from '../store'
import { IconX } from '../icons'

export function FeedbackModal() {
  const store = useStore()
  const isOpen = useFeedbackStore((s) => s.isOpen)
  const status = useFeedbackStore((s) => s.status)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') store.close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
  }, [isOpen, store])

  if (!isOpen) return null

  return (
    <div
      class="of-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="of-modal-title"
      {...{ [CAPTURE_IGNORE_ATTR]: 'true' }}
    >
      <div class="of-backdrop" onClick={store.close} />
      <div ref={panelRef} tabIndex={-1} class="of-panel">
        <div class="of-panel-head">
          <h2 id="of-modal-title" class="of-panel-title">
            {store.config.formSchema?.title ?? 'Send feedback'}
          </h2>
          <button type="button" class="of-icon-btn" aria-label="Close" onClick={store.close}>
            <IconX />
          </button>
        </div>
        <div class="of-panel-body">
          {status === 'success' ? <SuccessScreen /> : <FeedbackForm />}
        </div>
      </div>
    </div>
  )
}
