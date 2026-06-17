// Client-side mirrors of the feedback API limits. Kept in sync with the backend
// so the user gets immediate feedback instead of a 4xx after a long upload.
//   - >10 screenshots        → too many screenshots
//   - description >10000      → description exceeds 10000 characters
//   - per-file >10 MB         → file too large
//   - combined body >~104 MB  → request body too large

export const MAX_SCREENSHOTS = 10
export const DESCRIPTION_MAX = 10_000
export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB per file

// Server caps the whole body at ~104 MB; leave headroom for multipart overhead
// (field boundaries, environment JSON, framed parts).
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024

export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

export const SCREENSHOT_MIME = 'image/webp'
export const SCREENSHOT_EXT = 'webp'
export const SCREENSHOT_QUALITY = 0.85

// Only surface the description counter as the user nears the cap.
export const DESCRIPTION_COUNTER_THRESHOLD = DESCRIPTION_MAX - 1000

export const TITLE_MAX = 255
