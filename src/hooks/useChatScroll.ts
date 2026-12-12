import Taro from '@tarojs/taro'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export function shiftedScrollTop(top: number, previousHeight: number, nextHeight: number) {
  return Math.max(0, top + previousHeight - nextHeight)
}

export function keyboardBottomOffset(
  bottom: number,
  lastTurnTop: number,
  lastTurnHeight: number,
  viewportHeight: number,
) {
  // Lift short conversations too, but never scroll the entire latest reply out of sight.
  return lastTurnHeight <= viewportHeight ? Math.min(bottom, Math.max(0, lastTurnTop)) : bottom
}

export function createScrollFollow() {
  let following = true
  let previousTop = 0
  return {
    get following() {
      return following
    },
    reset() {
      following = true
      previousTop = 0
    },
    observe(top: number, height: number, viewport: number, userGesture: boolean) {
      if (userGesture && top < previousTop - 2) following = false
      if (viewport > 0 && height - top - viewport <= 48) following = true
      previousTop = top
    },
  }
}

export function isAwayFromBottom(
  top: number,
  height: number,
  viewport: number,
  following: boolean,
) {
  return !following && viewport > 0 && height - top - viewport > 120
}

/** Wait for the native view commit before scrolling; respect deliberate history reading. */
export function useChatScroll(
  conversationId: number | undefined,
  ready: boolean,
  revision: string,
  keyboard: number,
) {
  const follow = useRef(createScrollFollow())
  const viewport = useRef(0)
  const observedTop = useRef(0)
  const keyboardRef = useRef(keyboard)
  keyboardRef.current = keyboard
  const [restingHeight, setRestingHeight] = useState(0)
  const gestureUntil = useRef(0)
  const alive = useRef(true)
  const [scrollTop, setScrollTop] = useState(0)
  const [scrollTarget, setScrollTarget] = useState('')
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const scrollToBottom = useCallback(() => {
    Taro.nextTick(() => {
      if (!alive.current) return
      const query = Taro.createSelectorQuery()
      query.select('#chat-message-viewport').boundingClientRect()
      query.select('#chat-message-content').boundingClientRect()
      if (keyboardRef.current) query.selectAll('.chat-turn').boundingClientRect()
      query.exec(rects => {
        if (!alive.current) return
        const view = rects?.[0]
        const content = rects?.[1]
        if (!view?.height || !content) return
        const previousHeight = viewport.current
        viewport.current = view.height
        if (!keyboardRef.current) setRestingHeight(view.height)
        if (!follow.current.following) {
          if (previousHeight > 0 && previousHeight !== view.height) {
            setScrollTarget('')
            setScrollTop(shiftedScrollTop(observedTop.current, previousHeight, view.height))
          }
          return
        }
        const bottom = Math.max(0, content.height - view.height)
        const lastTurn = Array.isArray(rects?.[2]) ? rects[2][rects[2].length - 1] : null
        const target =
          keyboardRef.current && lastTurn
            ? keyboardBottomOffset(bottom, lastTurn.top - content.top, lastTurn.height, view.height)
            : bottom
        setScrollTop(previous => target + (previous % 1 === 0 ? 0.5 : 0))
        setScrollTarget(previous =>
          target < bottom
            ? ''
            : previous === 'chat-scroll-bottom-a'
              ? 'chat-scroll-bottom-b'
              : 'chat-scroll-bottom-a',
        )
      })
    })
  }, [])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    follow.current.reset()
    setAwayFromBottom(false)
  }, [conversationId])
  useLayoutEffect(() => {
    if (!ready) return
    scrollToBottom()
    const first = setTimeout(scrollToBottom, 60)
    const settled = setTimeout(scrollToBottom, 280)
    return () => {
      clearTimeout(first)
      clearTimeout(settled)
    }
  }, [conversationId, ready, revision, keyboard, scrollToBottom])
  return {
    scrollTop,
    scrollTarget,
    showScrollToBottom: awayFromBottom,
    // Keep the pre-keyboard content canvas: even a short reply moves with the composer.
    contentStyle:
      restingHeight > 0
        ? { minHeight: `${restingHeight}px`, boxSizing: 'border-box' as const }
        : undefined,
    scrollToBottom,
    followLatest() {
      follow.current.reset()
      setAwayFromBottom(false)
      scrollToBottom()
    },
    onTouchStart() {
      gestureUntil.current = Date.now() + 60_000
    },
    onTouchEnd() {
      gestureUntil.current = Date.now() + 600
    },
    onScroll(event: { detail: { scrollTop: number; scrollHeight: number } }) {
      observedTop.current = event.detail.scrollTop
      follow.current.observe(
        event.detail.scrollTop,
        event.detail.scrollHeight,
        viewport.current,
        Date.now() < gestureUntil.current,
      )
      setAwayFromBottom(
        isAwayFromBottom(
          event.detail.scrollTop,
          event.detail.scrollHeight,
          viewport.current,
          follow.current.following,
        ),
      )
    },
    onScrollToLower() {
      follow.current.reset()
      setAwayFromBottom(false)
    },
  }
}
