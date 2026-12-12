import { expect, it, vi } from 'vitest'
vi.mock('@tarojs/taro', () => ({ default: {} }))
import {
  createScrollFollow,
  isAwayFromBottom,
  shiftedScrollTop,
  keyboardBottomOffset,
} from './useChatScroll'
it('keeps the last short reply visible while lifting the conversation', () => {
  expect(keyboardBottomOffset(183, 50, 100, 388)).toBe(50)
  expect(keyboardBottomOffset(183, 500, 100, 388)).toBe(183)
  expect(keyboardBottomOffset(600, 50, 900, 388)).toBe(600)
})
it('moves history by the viewport loss and restores it when the keyboard closes', () => {
  expect(shiftedScrollTop(200, 600, 350)).toBe(450)
  expect(shiftedScrollTop(450, 350, 600)).toBe(200)
  expect(shiftedScrollTop(10, 350, 600)).toBe(0)
})
it('follows restored messages and layout resizing, but respects manual history reading', () => {
  const state = createScrollFollow()
  state.observe(600, 1200, 600, false)
  expect(state.following).toBe(true)
  state.observe(600, 1200, 300, false)
  expect(state.following).toBe(true)
  state.observe(400, 1200, 300, true)
  expect(state.following).toBe(false)
  state.observe(400, 1500, 300, false)
  expect(state.following).toBe(false)
  state.observe(1190, 1500, 300, true)
  expect(state.following).toBe(true)
})
it('sending a message or opening another chat resumes following', () => {
  const state = createScrollFollow()
  state.observe(500, 1000, 400, false)
  state.observe(200, 1000, 400, true)
  expect(state.following).toBe(false)
  state.reset()
  expect(state.following).toBe(true)
})
it('shows scroll-to-bottom button only when reading away from bottom', () => {
  expect(isAwayFromBottom(200, 1200, 500, false)).toBe(true)
  expect(isAwayFromBottom(650, 1200, 500, false)).toBe(false)
  expect(isAwayFromBottom(200, 1200, 500, true)).toBe(false)
})
