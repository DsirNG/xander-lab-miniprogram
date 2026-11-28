import { beforeEach, describe, expect, it, vi } from 'vitest'

const taroMocks = vi.hoisted(() => ({
  showModal: vi.fn(),
  showToast: vi.fn(),
  getStorageSync: vi.fn(() => 'zh'),
  getSystemInfoSync: vi.fn(() => ({ language: 'zh_CN' })),
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    ENV_TYPE: { WEAPP: 'WEAPP' },
    getEnv: () => 'WEAPP',
    showModal: taroMocks.showModal,
    showToast: taroMocks.showToast,
    getStorageSync: taroMocks.getStorageSync,
    getSystemInfoSync: taroMocks.getSystemInfoSync,
  },
}))

import {
  resetAppUpdateManagerForTest,
  setupAppUpdateManager,
  type MiniProgramUpdateManager,
} from './appUpdate'

describe('setupAppUpdateManager', () => {
  beforeEach(() => {
    resetAppUpdateManagerForTest()
    taroMocks.showModal.mockReset()
    taroMocks.showToast.mockReset()
    taroMocks.showModal.mockResolvedValue({ confirm: true, cancel: false })
    taroMocks.showToast.mockResolvedValue({ errMsg: 'showToast:ok' })
  })

  it('prompts and calls applyUpdate when a new WeChat version is ready, deduplicating registration', async () => {
    let onReady: (() => void) | undefined
    let onFailed: (() => void) | undefined
    const applyUpdate = vi.fn()
    const onCheckForUpdate = vi.fn()

    const fakeManager: MiniProgramUpdateManager = {
      onCheckForUpdate,
      onUpdateReady(cb) {
        onReady = cb
      },
      onUpdateFailed(cb) {
        onFailed = cb
      },
      applyUpdate,
    }

    setupAppUpdateManager(() => fakeManager)
    setupAppUpdateManager(() => fakeManager)
    expect(onCheckForUpdate).toHaveBeenCalledTimes(1)

    onReady?.()
    await vi.waitFor(() => expect(applyUpdate).toHaveBeenCalledTimes(1))
    expect(taroMocks.showModal).toHaveBeenCalledWith(
      expect.objectContaining({
        showCancel: false,
      }),
    )

    onFailed?.()
    expect(taroMocks.showToast).toHaveBeenCalledTimes(1)
  })
})
