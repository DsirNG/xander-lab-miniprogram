import { useEffect } from 'react'

/**
 * WeChat reports keyboard height natively; WebView/H5 does not. The APK
 * WebView resizes (or shrinks the visual viewport) when the keyboard opens, so
 * the keyboard height is the drop from the tallest viewport seen at this width.
 */
export function createKeyboardTracker(threshold = 120) {
  let baseline = 0
  let width = 0
  return {
    update(viewportWidth: number, viewportHeight: number): number {
      // Rotation changes the width: start a new baseline. Growth also resets it.
      if (!baseline || Math.abs(viewportWidth - width) > 1 || viewportHeight > baseline) {
        baseline = viewportHeight
        width = viewportWidth
      }
      const drop = Math.round(baseline - viewportHeight)
      return drop > threshold ? drop : 0
    },
  }
}

/** Subscribes to viewport changes and reports the keyboard height (0 = closed). */
export function subscribeH5Keyboard(onHeight: (height: number) => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  const viewport = window.visualViewport
  const tracker = createKeyboardTracker()
  const read = () => {
    const width = viewport?.width ?? window.innerWidth
    const height = viewport?.height ?? window.innerHeight
    onHeight(tracker.update(width, height))
  }
  read()
  const target: EventTarget = viewport ?? window
  target.addEventListener('resize', read)
  window.addEventListener('orientationchange', read)
  return () => {
    target.removeEventListener('resize', read)
    window.removeEventListener('orientationchange', read)
  }
}

export function useH5Keyboard(enabled: boolean, onHeight: (height: number) => void) {
  useEffect(() => {
    if (!enabled || process.env.TARO_ENV !== 'h5') return
    const stop = subscribeH5Keyboard(onHeight)
    return () => {
      stop()
      onHeight(0)
    }
  }, [enabled, onHeight])
}
