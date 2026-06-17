/** @jsxImportSource preact */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { CAPTURE_IGNORE_ATTR } from '../captureScreenshot'
import { SCREENSHOT_EXT, SCREENSHOT_MIME, SCREENSHOT_QUALITY } from '../limits'
import { IconCheck, IconSquare, IconType, IconUndo, IconX } from '../icons'

type Tool = 'rectangle' | 'text'

// Markup palette — picked to read well on screenshots regardless of the
// underlying UI colours.
const COLORS = ['#facc15', '#ec4899', '#06b6d4', '#dc2626'] as const
type Color = (typeof COLORS)[number]

interface Rectangle {
  kind: 'rectangle'
  x: number
  y: number
  w: number
  h: number
  color: Color
}

interface TextAnnotation {
  kind: 'text'
  x: number
  y: number
  text: string
  color: Color
}

type Annotation = Rectangle | TextAnnotation

const STROKE_WIDTH = 4
const MAX_TEXT_LENGTH = 120

interface Props {
  file: File
  onSave: (newFile: File) => void
  onCancel: () => void
}

export function ScreenshotAnnotator({ file, onSave, onCancel }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const textInputRef = useRef<HTMLInputElement>(null)

  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [dragging, setDragging] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )
  const [tool, setTool] = useState<Tool>('rectangle')
  const [color, setColor] = useState<Color>('#facc15')
  const [activeText, setActiveText] = useState<{ x: number; y: number; value: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Create the blob URL in the effect so its create/revoke lifecycle is tied
  // to mount/unmount.
  const [imgUrl, setImgUrl] = useState<string | null>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setImgUrl(url)
    return () => {
      URL.revokeObjectURL(url)
      setImgUrl(null)
    }
  }, [file])

  // Move focus into the annotator on open, restore on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()
    return () => previouslyFocused?.focus?.()
  }, [])

  // Own Escape while mounted (captured, to pre-empt the modal's Escape→close);
  // trap Tab within the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (activeText) setActiveText(null)
        else onCancel()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [activeText, onCancel])

  // Scale text size with image height so a 4k screenshot doesn't get tiny text.
  const fontSize = imgSize ? Math.max(18, Math.round(imgSize.h * 0.025)) : 18

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay || !imgSize) return
    overlay.width = imgSize.w
    overlay.height = imgSize.h
    const ctx = overlay.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, overlay.width, overlay.height)
    ctx.lineWidth = STROKE_WIDTH
    ctx.font = `bold ${fontSize}px sans-serif`
    ctx.textBaseline = 'top'
    drawAnnotations(ctx, annotations)
    if (dragging) {
      ctx.strokeStyle = color
      ctx.strokeRect(dragging.x, dragging.y, dragging.w, dragging.h)
    }
  }, [annotations, dragging, color, imgSize, fontSize])

  const getCoords = (e: JSX.TargetedPointerEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current
    if (!overlay || !imgSize) return { x: 0, y: 0 }
    const rect = overlay.getBoundingClientRect()
    const scaleX = imgSize.w / rect.width
    const scaleY = imgSize.h / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const commitActiveText = () => {
    if (activeText && activeText.value.trim()) {
      setAnnotations((prev) => [
        ...prev,
        { kind: 'text', x: activeText.x, y: activeText.y, text: activeText.value, color },
      ])
    }
    setActiveText(null)
  }

  const handlePointerDown = (e: JSX.TargetedPointerEvent<HTMLCanvasElement>) => {
    if (tool === 'text') return // text annotations are spawned on click
    const { x, y } = getCoords(e)
    overlayRef.current?.setPointerCapture(e.pointerId)
    setDragging({ x, y, w: 0, h: 0 })
  }

  const handlePointerMove = (e: JSX.TargetedPointerEvent<HTMLCanvasElement>) => {
    if (!dragging) return
    const { x, y } = getCoords(e)
    setDragging({ ...dragging, w: x - dragging.x, h: y - dragging.y })
  }

  const handleClick = (e: JSX.TargetedMouseEvent<HTMLCanvasElement>) => {
    if (tool !== 'text') return
    const overlay = overlayRef.current
    if (!overlay || !imgSize) return
    const rect = overlay.getBoundingClientRect()
    const scaleX = imgSize.w / rect.width
    const scaleY = imgSize.h / rect.height
    const x = (e.clientX - rect.left) * scaleX
    const y = (e.clientY - rect.top) * scaleY
    commitActiveText()
    setActiveText({ x, y, value: '' })
  }

  // Focus the text input after it mounts; rAF waits past the click that opened it.
  useEffect(() => {
    if (!activeText) return
    const id = requestAnimationFrame(() => textInputRef.current?.focus())
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line
  }, [activeText?.x, activeText?.y])

  const handlePointerUp = (e: JSX.TargetedPointerEvent<HTMLCanvasElement>) => {
    if (!dragging) return
    overlayRef.current?.releasePointerCapture(e.pointerId)
    const normalised: Rectangle = {
      kind: 'rectangle',
      x: dragging.w < 0 ? dragging.x + dragging.w : dragging.x,
      y: dragging.h < 0 ? dragging.y + dragging.h : dragging.y,
      w: Math.abs(dragging.w),
      h: Math.abs(dragging.h),
      color,
    }
    if (normalised.w > 4 && normalised.h > 4) {
      setAnnotations((prev) => [...prev, normalised])
    }
    setDragging(null)
  }

  const handleUndo = () => {
    if (activeText) {
      setActiveText(null)
      return
    }
    setAnnotations((prev) => prev.slice(0, -1))
  }

  const handleSave = async () => {
    if (!imgRef.current || !imgSize) return
    commitActiveText()
    setSaving(true)
    setError(null)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = imgSize.w
      canvas.height = imgSize.h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('No 2d context')
      ctx.drawImage(imgRef.current, 0, 0, imgSize.w, imgSize.h)
      ctx.lineWidth = STROKE_WIDTH
      ctx.font = `bold ${fontSize}px sans-serif`
      ctx.textBaseline = 'top'
      drawAnnotations(ctx, annotations)
      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Annotation flatten failed'))),
          SCREENSHOT_MIME,
          SCREENSHOT_QUALITY,
        )
      })
      const baseName = file.name.replace(/\.(png|jpe?g|gif|webp)$/i, '')
      const newFile = new File([blob], `${baseName}-annotated.${SCREENSHOT_EXT}`, {
        type: SCREENSHOT_MIME,
      })
      onSave(newFile)
    } catch {
      setError('Could not save annotation.')
    } finally {
      setSaving(false)
    }
  }

  const inputStyle =
    activeText && imgSize
      ? {
          left: `${(activeText.x / imgSize.w) * 100}%`,
          top: `${(activeText.y / imgSize.h) * 100}%`,
          color,
          borderColor: color,
        }
      : undefined

  const canUndo = annotations.length > 0 || activeText !== null

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      class="of-annot"
      role="dialog"
      aria-modal="true"
      aria-label="Annotate screenshot"
      {...{ [CAPTURE_IGNORE_ATTR]: 'true' }}
    >
      <div class="of-annot-bar">
        <span class="of-annot-title">Annotate</span>
        <div class="of-annot-tools">
          <div class="of-seg" role="radiogroup" aria-label="Tool">
            <button
              type="button"
              role="radio"
              aria-checked={tool === 'rectangle'}
              aria-label="Rectangle"
              class={tool === 'rectangle' ? 'of-active' : undefined}
              onClick={() => setTool('rectangle')}
            >
              <IconSquare />
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={tool === 'text'}
              aria-label="Text"
              class={tool === 'text' ? 'of-active' : undefined}
              onClick={() => setTool('text')}
            >
              <IconType />
            </button>
          </div>

          <div class="of-colors" role="radiogroup" aria-label="Color">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                class={`of-color${color === c ? ' of-active' : ''}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <button type="button" class="of-annot-btn" onClick={handleUndo} disabled={!canUndo}>
            <IconUndo />
            Undo
          </button>
          <button type="button" class="of-annot-btn" onClick={onCancel}>
            <IconX />
            Cancel
          </button>
          <button
            type="button"
            class="of-annot-btn of-primary"
            onClick={handleSave}
            disabled={saving || !imgSize}
          >
            <IconCheck />
            {saving ? 'Saving…' : 'Done'}
          </button>
        </div>
      </div>

      <div class="of-annot-stage">
        <div class="of-annot-canvas-wrap">
          {imgUrl && (
            <img
              ref={imgRef}
              src={imgUrl}
              alt=""
              onLoad={(e) => {
                const im = e.currentTarget
                setImgSize({ w: im.naturalWidth, h: im.naturalHeight })
                setError(null)
              }}
              onError={() => setError('Could not load image.')}
            />
          )}
          {imgSize && (
            <canvas
              ref={overlayRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onClick={handleClick}
              class={`of-annot-overlay ${tool === 'text' ? 'of-cursor-text' : 'of-cursor-cross'}`}
            />
          )}
          {activeText && (
            <input
              ref={textInputRef}
              value={activeText.value}
              maxLength={MAX_TEXT_LENGTH}
              onInput={(e) =>
                setActiveText({ ...activeText, value: (e.target as HTMLInputElement).value })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitActiveText()
                }
              }}
              onBlur={commitActiveText}
              placeholder="Label…"
              class="of-annot-text-input"
              style={inputStyle}
            />
          )}
        </div>
      </div>

      <div class="of-annot-foot" role={error ? 'alert' : undefined}>
        {error ? (
          <span class="of-err">{error}</span>
        ) : (
          <span class="of-hint">Drag to draw a box, or pick Text and click to add a label.</span>
        )}
      </div>
    </div>
  )
}

function drawAnnotations(ctx: CanvasRenderingContext2D, annotations: Annotation[]) {
  for (const a of annotations) {
    if (a.kind === 'rectangle') {
      ctx.strokeStyle = a.color
      ctx.strokeRect(a.x, a.y, a.w, a.h)
    } else {
      ctx.fillStyle = a.color
      ctx.fillText(a.text, a.x, a.y)
    }
  }
}
