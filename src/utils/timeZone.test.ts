import { afterEach, expect, it, vi } from 'vitest'
import { getTimeZone } from './timeZone'

afterEach(() => vi.restoreAllMocks())

it('passes the device time zone independently of interface language', () => {
  vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
    resolvedOptions: () => ({ timeZone: 'Asia/Shanghai' }),
  } as Intl.DateTimeFormat)
  expect(getTimeZone()).toBe('Asia/Shanghai')
})

it('defaults to China time when the mini-program engine has no Intl support', () => {
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => { throw new Error('unsupported') })
  expect(getTimeZone()).toBe('Asia/Shanghai')
})
