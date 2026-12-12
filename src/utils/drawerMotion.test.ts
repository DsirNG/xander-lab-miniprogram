import { describe, expect, it } from 'vitest'
import { drawerRatio, drawerReveal, sidebarMotion, surfaceRadius } from './drawerMotion'

describe('drawerMotion', () => {
  it('clamps the drag ratio and ignores an unmeasured drawer width', () => {
    expect(drawerRatio(-20, 200)).toBe(0)
    expect(drawerRatio(100, 200)).toBe(0.5)
    expect(drawerRatio(400, 200)).toBe(1)
    expect(drawerRatio(50, 0)).toBe(0)
  })

  it('eases the reveal with smoothstep like the WeChat WXS layer', () => {
    expect(drawerReveal(0)).toBe(0)
    expect(drawerReveal(0.5)).toBe(0.5)
    expect(drawerReveal(1)).toBe(1)
    expect(drawerReveal(0.25)).toBeCloseTo(0.15625)
  })

  it('fades and scales the sidebar between 96% and 100%', () => {
    expect(sidebarMotion(0, 200)).toEqual({ opacity: '0', transform: 'scale(0.96)' })
    expect(sidebarMotion(200, 200)).toEqual({ opacity: '1', transform: 'scale(1)' })
  })

  it('caps the surface corner at the shell radius variable', () => {
    expect(surfaceRadius(10)).toBe('min(var(--chat-shell-top-radius, 54px), 10px)')
    expect(surfaceRadius(500)).toBe('min(var(--chat-shell-top-radius, 54px), 54px)')
    expect(surfaceRadius(-5)).toBe('min(var(--chat-shell-top-radius, 54px), 0px)')
  })
})
