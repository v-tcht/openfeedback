import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { submitFeedback } from './submitFeedback'
import type { FeedbackSubmitArgs } from './types'

function makeArgs(overrides?: Partial<FeedbackSubmitArgs>): FeedbackSubmitArgs {
  return {
    endpoint: 'http://localhost:8080',
    projectKey: 'pk_test',
    title: 'Bug',
    description: 'Something broke',
    environment: { url: 'https://app.example.com' },
    screenshots: [],
    ...overrides,
  }
}

describe('submitFeedback', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('sends a POST to /v1/feedback with correct headers', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_123', screenshots: [] }),
    })
    globalThis.fetch = mockFetch

    await submitFeedback(makeArgs())

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [url, opts] = mockFetch.mock.calls[0]
    expect(url).toBe('http://localhost:8080/v1/feedback')
    expect(opts.method).toBe('POST')
    expect(opts.headers['X-Project-Key']).toBe('pk_test')
    expect(opts.body).toBeInstanceOf(FormData)
  })

  it('strips trailing slashes from endpoint', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_123', screenshots: [] }),
    })
    globalThis.fetch = mockFetch

    await submitFeedback(makeArgs({ endpoint: 'http://localhost:8080///' }))

    const [url] = mockFetch.mock.calls[0]
    expect(url).toBe('http://localhost:8080/v1/feedback')
  })

  it('includes form fields in FormData', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_123', screenshots: [] }),
    })
    globalThis.fetch = mockFetch

    await submitFeedback(
      makeArgs({
        userName: 'Ada',
        userEmail: 'ada@example.com',
        title: 'My Bug',
        description: 'Details here',
      }),
    )

    const body = mockFetch.mock.calls[0][1].body as FormData
    expect(body.get('title')).toBe('My Bug')
    expect(body.get('description')).toBe('Details here')
    expect(body.get('user_name')).toBe('Ada')
    expect(body.get('user_email')).toBe('ada@example.com')
    expect(body.get('environment')).toBeTruthy()
  })

  it('omits optional user fields when not provided', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_123', screenshots: [] }),
    })
    globalThis.fetch = mockFetch

    await submitFeedback(makeArgs({ userName: undefined, userEmail: undefined }))

    const body = mockFetch.mock.calls[0][1].body as FormData
    expect(body.has('user_name')).toBe(false)
    expect(body.has('user_email')).toBe(false)
  })

  it('appends screenshot files to FormData', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_123', screenshots: ['http://example.com/media/a.png'] }),
    })
    globalThis.fetch = mockFetch

    const file = new File([new Uint8Array(10)], 'screenshot.png', { type: 'image/png' })
    await submitFeedback(makeArgs({ screenshots: [file] }))

    const body = mockFetch.mock.calls[0][1].body as FormData
    const files = body.getAll('screenshots')
    expect(files).toHaveLength(1)
  })

  it('returns id and screenshots on success', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 'fb_abc',
          screenshots: ['http://example.com/media/1.png'],
        }),
    })

    const result = await submitFeedback(makeArgs())
    expect(result.id).toBe('fb_abc')
    expect(result.screenshots).toEqual(['http://example.com/media/1.png'])
  })

  it('defaults screenshots to empty array when null', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'fb_abc', screenshots: null }),
    })

    const result = await submitFeedback(makeArgs())
    expect(result.screenshots).toEqual([])
  })

  it('throws on HTTP error with JSON error message', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: () => Promise.resolve({ error: 'title is required' }),
    })

    await expect(submitFeedback(makeArgs())).rejects.toThrow('title is required')
  })

  it('throws on HTTP error with JSON message field', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ message: 'internal error' }),
    })

    await expect(submitFeedback(makeArgs())).rejects.toThrow('internal error')
  })

  it('throws generic message when error body is not JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.reject(new Error('not json')),
    })

    await expect(submitFeedback(makeArgs())).rejects.toThrow('Feedback submission failed (503)')
  })

  it('throws on network failure', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(submitFeedback(makeArgs())).rejects.toThrow('Failed to fetch')
  })
})
