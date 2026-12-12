import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ setClipboardData: vi.fn() }))
vi.mock('@tarojs/taro', () => ({ default: { setClipboardData: mocks.setClipboardData } }))

import { openRemoteFile, shareText } from './h5Delivery'

describe('h5Delivery', () => {
  beforeEach(() => {
    mocks.setClipboardData.mockReset()
    mocks.setClipboardData.mockResolvedValue(undefined)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('opens remote files in a new context without leaking the opener', () => {
    const open = vi.fn(() => ({}))
    vi.stubGlobal('window', { open, location: { assign: vi.fn() } })
    openRemoteFile('https://cdn.example.com/a.pdf')
    expect(open).toHaveBeenCalledWith('https://cdn.example.com/a.pdf', '_blank', 'noopener,noreferrer')
  })

  it('navigates in place when the popup is blocked', () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { open: vi.fn(() => null), location: { assign } })
    openRemoteFile('https://cdn.example.com/a.pdf')
    expect(assign).toHaveBeenCalledWith('https://cdn.example.com/a.pdf')
  })

  it('shares text through the system sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share })
    await shareText('hello')
    expect(share).toHaveBeenCalledWith({ text: 'hello' })
    expect(mocks.setClipboardData).not.toHaveBeenCalled()
  })

  it('treats a dismissed share sheet as success, not a failure to copy', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue({ name: 'AbortError' }) })
    await shareText('hello')
    expect(mocks.setClipboardData).not.toHaveBeenCalled()
  })

  it('falls back to the clipboard when sharing is unsupported or fails', async () => {
    vi.stubGlobal('navigator', {})
    await shareText('hello')
    expect(mocks.setClipboardData).toHaveBeenCalledWith({ data: 'hello' })
    mocks.setClipboardData.mockClear()
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('denied')) })
    await shareText('again')
    expect(mocks.setClipboardData).toHaveBeenCalledWith({ data: 'again' })
  })
})
