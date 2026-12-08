import { describe, expect, it, vi } from 'vitest'

vi.mock('@tarojs/taro', () => ({ default: {} }))

import { getDisplayAppVersion } from './appVersion'

describe('getDisplayAppVersion', () => {
  it('prefers the WeChat release runtime version when present', () => {
    expect(
      getDisplayAppVersion({
        getAccountInfo: () => ({ miniProgram: { envVersion: 'release', version: '1.4.2' } }),
        buildVersion: '1.0.0',
        packageVersion: '0.1.0',
      }),
    ).toBe('v1.4.2')
  })

  it('falls back to buildVersion and labels trial/develop editions when WeChat omits version', () => {
    expect(
      getDisplayAppVersion({
        getAccountInfo: () => ({ miniProgram: { envVersion: 'trial', version: '' } }),
        buildVersion: '1.2.0',
        packageVersion: '0.1.0',
      }),
    ).toBe('v1.2.0 (trial)')

    expect(
      getDisplayAppVersion({
        getAccountInfo: () => ({ miniProgram: { envVersion: 'develop', version: '' } }),
        buildVersion: '',
        packageVersion: '0.1.0',
      }),
    ).toBe('v0.1.0 (dev)')
  })

  it('falls back cleanly when getAccountInfoSync is unavailable or throws', () => {
    expect(
      getDisplayAppVersion({
        getAccountInfo: () => {
          throw new Error('unsupported')
        },
        buildVersion: '',
        packageVersion: '0.1.0',
      }),
    ).toBe('v0.1.0')
  })
})
