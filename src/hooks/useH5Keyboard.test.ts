import { describe, expect, it } from 'vitest'
import { createKeyboardTracker } from './useH5Keyboard'

describe('createKeyboardTracker', () => {
  it('reports the viewport drop once it passes the threshold', () => {
    const tracker = createKeyboardTracker()
    expect(tracker.update(390, 800)).toBe(0)
    expect(tracker.update(390, 780)).toBe(0) // browser chrome wobble, not a keyboard
    expect(tracker.update(390, 500)).toBe(300)
    expect(tracker.update(390, 800)).toBe(0)
  })

  it('treats rotation as a new baseline instead of a keyboard', () => {
    const tracker = createKeyboardTracker()
    tracker.update(390, 800)
    expect(tracker.update(800, 390)).toBe(0)
    expect(tracker.update(800, 120)).toBe(270)
  })

  it('learns a taller viewport after the system bars hide', () => {
    const tracker = createKeyboardTracker()
    tracker.update(390, 760)
    expect(tracker.update(390, 820)).toBe(0)
    expect(tracker.update(390, 520)).toBe(300)
  })
})
