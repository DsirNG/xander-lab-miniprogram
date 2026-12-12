/**
 * Pure motion curves shared by the JS drawer (H5 / APK). They mirror
 * `native/chat-drawer/gesture.wxs` so both runtimes feel identical.
 */
export function drawerRatio(offset: number, width: number): number {
  return width > 0 ? Math.max(0, Math.min(1, offset / width)) : 0
}

/** Smoothstep, same easing the WeChat WXS layer applies to the sidebar. */
export function drawerReveal(ratio: number): number {
  return ratio * ratio * (3 - 2 * ratio)
}

/** Sidebar fades in and grows from 96% to 100% while the surface slides away. */
export function sidebarMotion(offset: number, width: number): { opacity: string; transform: string } {
  const reveal = drawerReveal(drawerRatio(offset, width))
  return { opacity: String(reveal), transform: `scale(${0.96 + 0.04 * reveal})` }
}

/** The sliding surface rounds its left corners as it leaves the screen edge. */
export function surfaceRadius(offset: number, max = 54): string {
  const px = Math.round(Math.min(max, Math.max(0, offset)))
  return `min(var(--chat-shell-top-radius, ${max}px), ${px}px)`
}
