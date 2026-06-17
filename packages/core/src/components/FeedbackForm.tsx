/** @jsxImportSource preact */
import { useLayoutEffect } from 'preact/hooks'
import type { JSX } from 'preact'
import { collectEnvironment, collectIdentity } from '../collectEnvironment'
import { submitFeedback } from '../submitFeedback'
import { ContextDisclosure } from './ContextDisclosure'
import { ScreenshotList } from './ScreenshotList'
import { useFeedbackStore, useStore } from '../store'
import {
  DESCRIPTION_COUNTER_THRESHOLD,
  DESCRIPTION_MAX,
  MAX_TOTAL_BYTES,
  TITLE_MAX,
} from '../limits'
import { IconSend, IconSpinner } from '../icons'

export function FeedbackForm() {
  const store = useStore()
  const draft = useFeedbackStore((s) => s.draft)
  const screenshots = useFeedbackStore((s) => s.screenshots)
  const status = useFeedbackStore((s) => s.status)
  const errorMessage = useFeedbackStore((s) => s.errorMessage)
  const environment = useFeedbackStore((s) => s.environment)
  const identity = useFeedbackStore((s) => s.identity)

  // Snapshot environment + identity once when the form mounts (i.e. each time
  // the modal opens) so the preview is stable and submit sends what the user
  // reviewed.
  useLayoutEffect(() => {
    store.captureSnapshot(collectEnvironment(store.config), collectIdentity(store.config))
    // eslint-disable-next-line
  }, [])

  const submitting = status === 'submitting'
  const canSubmit =
    draft.title.trim().length > 0 && draft.description.trim().length > 0 && !submitting

  const handleSubmit = async (e: JSX.TargetedEvent<HTMLFormElement, Event>) => {
    e.preventDefault()
    if (!canSubmit || !environment) return
    store.setError(null)
    // Backstop: annotation can grow a file past the add-time total-size guard.
    const totalBytes = screenshots.reduce((sum, s) => sum + s.file.size, 0)
    if (totalBytes > MAX_TOTAL_BYTES) {
      store.setError('Attachments exceed the total upload size.')
      return
    }
    store.setStatus('submitting')
    try {
      const result = await submitFeedback({
        endpoint: store.config.endpoint,
        projectKey: store.config.projectKey,
        title: draft.title.trim().slice(0, TITLE_MAX),
        description: draft.description.trim().slice(0, DESCRIPTION_MAX),
        userName: identity?.userName,
        userEmail: identity?.userEmail,
        environment,
        screenshots: screenshots.map((s) => s.file),
      })
      store.setLastIssue(result)
    } catch (err) {
      store.setError(err instanceof Error ? err.message : 'Could not send feedback.')
    }
  }

  return (
    <form class="of-form" onSubmit={handleSubmit}>
      {(identity?.userName || identity?.userEmail) && (
        <div class="of-reporting">
          Reporting as <strong>{identity.userName ?? identity.userEmail}</strong>
        </div>
      )}

      <div class="of-field">
        <label class="of-label" for="of-title">
          Title <span class="of-required">*</span>
        </label>
        <input
          id="of-title"
          class="of-input"
          type="text"
          required
          maxLength={TITLE_MAX}
          value={draft.title}
          onInput={(e) => store.setDraft({ title: (e.target as HTMLInputElement).value })}
          placeholder="Brief summary"
        />
      </div>

      <div class="of-field">
        <label class="of-label" for="of-description">
          Description <span class="of-required">*</span>
        </label>
        <textarea
          id="of-description"
          class="of-textarea"
          required
          rows={5}
          maxLength={DESCRIPTION_MAX}
          value={draft.description}
          onInput={(e) =>
            store.setDraft({ description: (e.target as HTMLTextAreaElement).value })
          }
          placeholder="What happened? What did you expect?"
        />
        {draft.description.length >= DESCRIPTION_COUNTER_THRESHOLD && (
          <p
            class={`of-counter${draft.description.length >= DESCRIPTION_MAX ? ' of-counter-max' : ''}`}
          >
            {draft.description.length}/{DESCRIPTION_MAX}
          </p>
        )}
      </div>

      <div class="of-field">
        <label class="of-label">Screenshots</label>
        <ScreenshotList />
      </div>

      <ContextDisclosure environment={environment} />

      {errorMessage && (
        <div class="of-error" role="alert">
          {errorMessage}
        </div>
      )}

      <div class="of-footer">
        <p class="of-disclaimer">Technical context above is attached to help us debug.</p>
        <button type="submit" class="of-submit" disabled={!canSubmit}>
          {submitting ? <IconSpinner /> : <IconSend />}
          {submitting ? 'Sending…' : 'Send feedback'}
        </button>
      </div>
    </form>
  )
}
