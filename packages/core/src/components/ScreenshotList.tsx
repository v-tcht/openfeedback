/** @jsxImportSource preact */
import { useRef, useState } from 'preact/hooks'
import { captureScreenshot } from '../captureScreenshot'
import { ScreenshotAnnotator } from './ScreenshotAnnotator'
import { useFeedbackStore, useStore } from '../store'
import { ALLOWED_IMAGE_TYPES, MAX_FILE_BYTES, MAX_SCREENSHOTS } from '../limits'
import { IconCamera, IconPencil, IconPlus, IconX } from '../icons'
import type { AddScreenshotResult } from '../store'

export function ScreenshotList() {
  const store = useStore()
  const screenshots = useFeedbackStore((s) => s.screenshots)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [capturing, setCapturing] = useState(false)
  const [annotatingId, setAnnotatingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const enableScreenshot = store.config.enableScreenshot !== false
  const atLimit = screenshots.length >= MAX_SCREENSHOTS

  const messageForReject = (reason: Exclude<AddScreenshotResult, 'ok'>) =>
    reason === 'too-many'
      ? `You can attach at most ${MAX_SCREENSHOTS} screenshots.`
      : 'These files exceed the total upload size.'

  const handleCapture = async () => {
    setError(null)
    if (atLimit) {
      setError(`You can attach at most ${MAX_SCREENSHOTS} screenshots.`)
      return
    }
    setCapturing(true)
    try {
      const file = await captureScreenshot(store.config.captureProviders ?? [])
      if (file.size > MAX_FILE_BYTES) {
        setError('The screenshot is too large.')
        return
      }
      const result = store.addScreenshot(file)
      if (result !== 'ok') setError(messageForReject(result))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot capture failed.')
    } finally {
      setCapturing(false)
    }
  }

  const handleFiles = (files: FileList | null) => {
    if (!files) return
    setError(null)
    for (const file of Array.from(files)) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Only image files are allowed.')
        continue
      }
      if (file.size > MAX_FILE_BYTES) {
        setError('A file is too large (max 10 MB).')
        continue
      }
      const result = store.addScreenshot(file)
      if (result !== 'ok') {
        setError(messageForReject(result))
        break
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const annotatingShot = annotatingId ? screenshots.find((s) => s.id === annotatingId) : null

  return (
    <div class="of-shots">
      <div class="of-shot-actions">
        {enableScreenshot && (
          <button
            type="button"
            class="of-btn"
            onClick={handleCapture}
            disabled={capturing || atLimit}
          >
            <IconCamera />
            {capturing ? 'Capturing…' : 'Capture page'}
          </button>
        )}
        <button
          type="button"
          class="of-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={atLimit}
        >
          <IconPlus />
          Add file
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          multiple
          onChange={(e) => handleFiles((e.target as HTMLInputElement).files)}
          class="of-hidden"
        />
        <span class="of-shot-count">
          {screenshots.length}/{MAX_SCREENSHOTS}
        </span>
      </div>

      {error && (
        <p class="of-inline-error" role="alert">
          {error}
        </p>
      )}

      {screenshots.length > 0 && (
        <ul class="of-shot-grid">
          {screenshots.map((shot) => (
            <li key={shot.id} class="of-shot-item">
              <img src={shot.previewUrl} alt="" />
              <div class="of-shot-overlay">
                <button
                  type="button"
                  onClick={() => setAnnotatingId(shot.id)}
                  aria-label="Annotate"
                >
                  <IconPencil />
                </button>
                <button
                  type="button"
                  class="of-remove"
                  onClick={() => store.removeScreenshot(shot.id)}
                  aria-label="Remove screenshot"
                >
                  <IconX />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {annotatingShot && (
        <ScreenshotAnnotator
          file={annotatingShot.file}
          onSave={(newFile) => {
            store.replaceScreenshot(annotatingShot.id, newFile)
            setAnnotatingId(null)
          }}
          onCancel={() => setAnnotatingId(null)}
        />
      )}
    </div>
  )
}
