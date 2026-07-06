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
import type { FormField } from '../types'

export function FeedbackForm() {
  const store = useStore()
  const draft = useFeedbackStore((s) => s.draft)
  const formValues = useFeedbackStore((s) => s.formValues)
  const screenshots = useFeedbackStore((s) => s.screenshots)
  const status = useFeedbackStore((s) => s.status)
  const errorMessage = useFeedbackStore((s) => s.errorMessage)
  const environment = useFeedbackStore((s) => s.environment)
  const identity = useFeedbackStore((s) => s.identity)

  const schema = store.config.formSchema

  useLayoutEffect(() => {
    store.captureSnapshot(collectEnvironment(store.config), collectIdentity(store.config))
    // eslint-disable-next-line
  }, [])

  const submitting = status === 'submitting'

  const canSubmit = (() => {
    if (submitting) return false
    if (schema) {
      return schema.fields
        .filter((f) => f.required)
        .every((f) => {
          const v = formValues[f.id]
          // Boolean fields are satisfied by any explicit value (true or false);
          // only undefined means the user hasn't interacted yet.
          if (f.type === 'boolean') return v !== undefined
          return v !== undefined && v !== '' && v !== null
        })
    }
    return draft.title.trim().length > 0 && draft.description.trim().length > 0
  })()

  const handleSubmit = async (e: JSX.TargetedEvent<HTMLFormElement, Event>) => {
    e.preventDefault()
    if (!canSubmit || !environment) return
    store.setError(null)
    const totalBytes = screenshots.reduce((sum, s) => sum + s.file.size, 0)
    if (totalBytes > MAX_TOTAL_BYTES) {
      store.setError('Attachments exceed the total upload size.')
      return
    }
    store.setStatus('submitting')
    try {
      const result = await submitFeedback({
        projectId: store.config.projectId,
        relayUrl: store.config.relayUrl,
        endpoint: store.config.endpoint,
        projectKey: store.config.projectKey,
        ...(schema
          ? { formData: formValues }
          : {
              title: draft.title.trim().slice(0, TITLE_MAX),
              description: draft.description.trim().slice(0, DESCRIPTION_MAX),
            }),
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

  const submitLabel = schema?.submitText ?? 'Send feedback'

  return (
    <form class="of-form" onSubmit={handleSubmit}>
      {(identity?.userName || identity?.userEmail) && (
        <div class="of-reporting">
          Reporting as <strong>{identity.userName ?? identity.userEmail}</strong>
        </div>
      )}

      {schema ? (
        schema.fields.map((field) => (
          <DynamicField
            key={field.id}
            field={field}
            value={formValues[field.id]}
            onChange={(v) => store.setFormValue(field.id, v)}
          />
        ))
      ) : (
        <>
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
        </>
      )}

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
          {submitting ? 'Sending…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Dynamic field renderer
// ---------------------------------------------------------------------------

interface DynamicFieldProps {
  field: FormField
  value: unknown
  onChange: (v: unknown) => void
}

function DynamicField({ field, value, onChange }: DynamicFieldProps) {
  const id = `of-field-${field.id}`

  return (
    <div class="of-field">
      <label class="of-label" for={id}>
        {field.label}
        {field.required && <span class="of-required"> *</span>}
      </label>

      {field.type === 'textarea' && (
        <textarea
          id={id}
          class="of-textarea"
          rows={4}
          value={(value as string) ?? ''}
          onInput={(e) => onChange((e.target as HTMLTextAreaElement).value)}
          required={field.required}
        />
      )}

      {field.type === 'text' && (
        <input
          id={id}
          class="of-input"
          type="text"
          value={(value as string) ?? ''}
          onInput={(e) => onChange((e.target as HTMLInputElement).value)}
          required={field.required}
        />
      )}

      {field.type === 'nps' && (
        <NpsField id={id} value={value as number | undefined} onChange={onChange} />
      )}

      {field.type === 'rating' && (
        <RatingField
          id={id}
          min={field.min ?? 1}
          max={field.max ?? 5}
          value={value as number | undefined}
          onChange={onChange}
        />
      )}

      {field.type === 'select' && field.options && (
        <select
          id={id}
          class="of-input"
          value={(value as string) ?? ''}
          onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
          required={field.required}
        >
          <option value="">Select…</option>
          {field.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}

      {field.type === 'boolean' && (
        <label class="of-toggle-label">
          <input
            type="checkbox"
            checked={!!value}
            onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
          />
          <span>{field.label}</span>
        </label>
      )}
    </div>
  )
}

function NpsField({
  id,
  value,
  onChange,
}: {
  id: string
  value: number | undefined
  onChange: (v: unknown) => void
}) {
  const scores = Array.from({ length: 11 }, (_, i) => i)
  return (
    <div class="of-nps" role="group" id={id}>
      {scores.map((n) => (
        <button
          key={n}
          type="button"
          class={`of-nps-btn${value === n ? ' of-nps-selected' : ''}`}
          onClick={() => onChange(n)}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

function RatingField({
  id,
  min,
  max,
  value,
  onChange,
}: {
  id: string
  min: number
  max: number
  value: number | undefined
  onChange: (v: unknown) => void
}) {
  const stars = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  return (
    <div class="of-rating" role="group" id={id}>
      {stars.map((n) => (
        <button
          key={n}
          type="button"
          class={`of-star${value !== undefined && n <= value ? ' of-star-filled' : ''}`}
          onClick={() => onChange(n)}
          aria-label={`${n} star${n !== 1 ? 's' : ''}`}
        >
          ★
        </button>
      ))}
    </div>
  )
}
