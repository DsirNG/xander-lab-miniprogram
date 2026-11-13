import { afterEach, expect, it, vi } from 'vitest'
vi.mock('@/i18n', () => ({ t: (key: string) => key }))
import { formatDateTime } from './format'

afterEach(() => vi.unstubAllEnvs())

it('converts UTC instants to China time across midnight', () => {
  vi.stubEnv('TZ', 'Asia/Shanghai')
  expect(formatDateTime('2026-11-13T16:05:00Z')).toBe('2026-11-14 00:05')
  expect(formatDateTime('2026-11-14T00:05:00+08:00')).toBe('2026-11-14 00:05')
})

it('preserves historical timestamps without zone information', () => {
  expect(formatDateTime('2026-11-13T16:05:00')).toBe('2026-11-13 16:05')
  expect(formatDateTime(null)).toBe('-')
})
