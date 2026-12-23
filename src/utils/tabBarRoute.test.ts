import { describe, expect, it, vi } from 'vitest'
vi.mock('@tarojs/taro', () => ({
  default: { getStorageSync: () => '', getSystemInfoSync: () => ({ language: 'zh' }) },
}))
import { getVisibleTabItems, isTabAllowed, TAB_ITEMS } from './tabBarRoute'

describe('main shell tab metadata', () => {
  it('keeps the four tabs in their visual order', () => {
    expect(TAB_ITEMS.map(item => item.key)).toEqual(['chat', 'files', 'article', 'user'])
  })

  it('contains no page URL navigation contract', () => {
    expect(TAB_ITEMS.every(item => !('url' in item))).toBe(true)
  })

  it('keeps only article and user tabs in minimal weapp mode', () => {
    expect(getVisibleTabItems(true, true).map(item => item.key)).toEqual(['article', 'user'])
    expect(isTabAllowed('article', true, true)).toBe(true)
    expect(isTabAllowed('user', true, true)).toBe(true)
    expect(isTabAllowed('chat', true, true)).toBe(false)
    expect(isTabAllowed('files', true, true)).toBe(false)
  })

  it('preserves non-weapp tab visibility rules', () => {
    expect(getVisibleTabItems(true, false).map(item => item.key)).toEqual([
      'chat',
      'files',
      'article',
      'user',
    ])
    expect(getVisibleTabItems(false, false).map(item => item.key)).toEqual([
      'files',
      'article',
      'user',
    ])
  })
})
