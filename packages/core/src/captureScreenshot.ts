import { SCREENSHOT_EXT, SCREENSHOT_MIME, SCREENSHOT_QUALITY } from './limits'
import type { CaptureProvider } from './types'

// Opt-out attribute: elements carrying it (e.g. the widget's own modal) are
// excluded from the captured screenshot.
export const CAPTURE_IGNORE_ATTR = 'data-openfeedback-capture-ignore'

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (e) => {
      URL.revokeObjectURL(url)
      reject(e)
    }
    img.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Composite blob failed'))),
      SCREENSHOT_MIME,
      SCREENSHOT_QUALITY,
    )
  })
}

/**
 * Capture a screenshot of the current page using html-to-image (loaded
 * lazily so consumers who never screenshot never download it).
 *
 * The default path is a plain DOM capture. Apps with content html-to-image
 * cannot serialize (WebGL/canvas, e.g. a map) can pass `captureProviders`;
 * each provider receives the composite canvas and may draw additional layers
 * onto it (the page screenshot is drawn on top afterwards, so opaque DOM
 * pixels still cover provider layers and transparent gaps reveal them).
 *
 * Output is a WebP File.
 */
export async function captureScreenshot(captureProviders: CaptureProvider[] = []): Promise<File> {
  // Lazy chunk: esbuild emits html-to-image separately from the entry.
  const { toBlob } = await import('html-to-image')

  const pixelRatio = Math.min(window.devicePixelRatio, 2)
  const pageBlob = await toBlob(document.body, {
    cacheBust: true,
    pixelRatio,
    filter: (node) =>
      !(node instanceof HTMLElement && node.hasAttribute(CAPTURE_IGNORE_ATTR)),
  })
  if (!pageBlob) throw new Error('Screenshot blob conversion failed')

  // Fast path: no providers → return the page capture directly.
  if (captureProviders.length === 0) {
    const direct = await blobToImage(pageBlob)
    const out = document.createElement('canvas')
    out.width = direct.naturalWidth
    out.height = direct.naturalHeight
    const ctx = out.getContext('2d')
    if (!ctx) {
      return new File([pageBlob], `screenshot-${Date.now()}.${SCREENSHOT_EXT}`, {
        type: SCREENSHOT_MIME,
      })
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(direct, 0, 0)
    const blob = await canvasToBlob(out)
    return new File([blob], `screenshot-${Date.now()}.${SCREENSHOT_EXT}`, { type: SCREENSHOT_MIME })
  }

  const pageImg = await blobToImage(pageBlob)
  const out = document.createElement('canvas')
  out.width = pageImg.naturalWidth
  out.height = pageImg.naturalHeight
  const ctx = out.getContext('2d')
  if (!ctx) {
    return new File([pageBlob], `screenshot-${Date.now()}.${SCREENSHOT_EXT}`, {
      type: SCREENSHOT_MIME,
    })
  }

  // White base so transparent gaps in the page screenshot don't read as black.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out.width, out.height)

  // Provider layers first (visible only where the page screenshot is
  // transparent, e.g. a WebGL canvas region).
  for (const provider of captureProviders) {
    try {
      await provider({ canvas: out })
    } catch {
      // A failing provider must not abort the whole capture.
    }
  }

  // Page on top — opaque pixels cover provider layers; transparent pixels
  // leave them visible.
  ctx.drawImage(pageImg, 0, 0)

  const blob = await canvasToBlob(out)
  return new File([blob], `screenshot-${Date.now()}.${SCREENSHOT_EXT}`, { type: SCREENSHOT_MIME })
}
