import { describe, it, expect, vi, beforeEach } from 'vitest'
import { FeedbackStore } from './store'
import type { OpenFeedbackConfig } from './types'

function makeConfig(overrides?: Partial<OpenFeedbackConfig>): OpenFeedbackConfig {
  return {
    endpoint: 'http://localhost:8080',
    projectKey: 'pk_test',
    ...overrides,
  }
}

function makeFile(name: string, sizeBytes = 100): File {
  const data = new Uint8Array(sizeBytes)
  return new File([data], name, { type: 'image/png' })
}

describe('FeedbackStore', () => {
  let store: FeedbackStore

  beforeEach(() => {
    store = new FeedbackStore(makeConfig())
  })

  it('starts closed and idle', () => {
    const s = store.getState()
    expect(s.isOpen).toBe(false)
    expect(s.status).toBe('idle')
    expect(s.screenshots).toEqual([])
    expect(s.draft.title).toBe('')
    expect(s.draft.description).toBe('')
  })

  it('open sets isOpen and resets error', () => {
    store.setError('something broke')
    store.open()
    const s = store.getState()
    expect(s.isOpen).toBe(true)
    expect(s.status).toBe('idle')
    expect(s.errorMessage).toBeNull()
  })

  it('close resets state', () => {
    store.open()
    store.setDraft({ title: 'Bug', description: 'Broken' })
    store.close()
    const s = store.getState()
    expect(s.isOpen).toBe(false)
    expect(s.draft.title).toBe('')
    expect(s.screenshots).toEqual([])
  })

  it('setDraft merges partial updates', () => {
    store.setDraft({ title: 'Bug' })
    expect(store.getState().draft.title).toBe('Bug')
    expect(store.getState().draft.description).toBe('')

    store.setDraft({ description: 'Details' })
    expect(store.getState().draft.title).toBe('Bug')
    expect(store.getState().draft.description).toBe('Details')
  })

  it('addScreenshot succeeds within limits', () => {
    const result = store.addScreenshot(makeFile('a.png'))
    expect(result).toBe('ok')
    expect(store.getState().screenshots).toHaveLength(1)
    expect(store.getState().screenshots[0].file.name).toBe('a.png')
  })

  it('addScreenshot rejects when at max count', () => {
    for (let i = 0; i < 10; i++) {
      store.addScreenshot(makeFile(`${i}.png`))
    }
    const result = store.addScreenshot(makeFile('11.png'))
    expect(result).toBe('too-many')
    expect(store.getState().screenshots).toHaveLength(10)
  })

  it('addScreenshot rejects when total size exceeded', () => {
    const bigSize = 60 * 1024 * 1024
    store.addScreenshot(makeFile('big1.png', bigSize))
    const result = store.addScreenshot(makeFile('big2.png', bigSize))
    expect(result).toBe('total-too-big')
    expect(store.getState().screenshots).toHaveLength(1)
  })

  it('removeScreenshot removes by id', () => {
    store.addScreenshot(makeFile('a.png'))
    store.addScreenshot(makeFile('b.png'))
    const id = store.getState().screenshots[0].id
    store.removeScreenshot(id)
    expect(store.getState().screenshots).toHaveLength(1)
    expect(store.getState().screenshots[0].file.name).toBe('b.png')
  })

  it('replaceScreenshot swaps the file', () => {
    store.addScreenshot(makeFile('orig.png'))
    const id = store.getState().screenshots[0].id
    store.replaceScreenshot(id, makeFile('replaced.png'))
    expect(store.getState().screenshots).toHaveLength(1)
    expect(store.getState().screenshots[0].file.name).toBe('replaced.png')
    expect(store.getState().screenshots[0].id).toBe(id)
  })

  it('setStatus updates status', () => {
    store.setStatus('submitting')
    expect(store.getState().status).toBe('submitting')
  })

  it('setError sets error state', () => {
    store.setError('boom')
    const s = store.getState()
    expect(s.errorMessage).toBe('boom')
    expect(s.status).toBe('error')
  })

  it('setError(null) clears error', () => {
    store.setError('boom')
    store.setError(null)
    const s = store.getState()
    expect(s.errorMessage).toBeNull()
    expect(s.status).toBe('idle')
  })

  it('setLastIssue transitions to success', () => {
    store.setLastIssue({ id: 'fb_123', screenshots: [] })
    const s = store.getState()
    expect(s.status).toBe('success')
    expect(s.lastIssue?.id).toBe('fb_123')
  })

  it('subscribe notifies on changes', () => {
    const fn = vi.fn()
    store.subscribe(fn)
    store.open()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('unsubscribe stops notifications', () => {
    const fn = vi.fn()
    const unsub = store.subscribe(fn)
    unsub()
    store.open()
    expect(fn).not.toHaveBeenCalled()
  })

  it('setConfig updates config and bumps configVersion', () => {
    const v0 = store.getState().configVersion
    store.setConfig({ appVersion: '2.0.0' })
    expect(store.config.appVersion).toBe('2.0.0')
    expect(store.getState().configVersion).toBe(v0 + 1)
  })

  it('setConfig with user updates identity', () => {
    store.setConfig({ user: { name: 'Ada', email: 'ada@example.com' } })
    const s = store.getState()
    expect(s.identity?.userName).toBe('Ada')
    expect(s.identity?.userEmail).toBe('ada@example.com')
  })

  it('captureSnapshot stores environment and identity', () => {
    store.captureSnapshot(
      { url: 'https://example.com', user_agent: 'Test/1.0' },
      { userName: 'Bob' },
    )
    const s = store.getState()
    expect(s.environment?.url).toBe('https://example.com')
    expect(s.identity?.userName).toBe('Bob')
  })
})
