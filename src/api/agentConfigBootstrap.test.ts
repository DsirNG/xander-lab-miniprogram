import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ getConfig: vi.fn() }))
vi.mock('./agent', () => ({ agentApi: { getConfig: mocks.getConfig } }))

import { preloadAgentConfig, resetAgentConfigBootstrap, resolveChatEnabled } from './agentConfigBootstrap'

describe('agentConfigBootstrap', () => {
  beforeEach(() => {
    resetAgentConfigBootstrap()
    mocks.getConfig.mockReset()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('deduplicates concurrent preload calls and resolves webChatEnabled on H5', async () => {
    vi.stubEnv('TARO_ENV', 'h5')
    mocks.getConfig.mockResolvedValue({ chatEnabled: false, webChatEnabled: true, miniappChatEnabled: false })
    const [first, second] = await Promise.all([preloadAgentConfig(), preloadAgentConfig()])
    expect(first).toBe(true)
    expect(second).toBe(true)
    expect(mocks.getConfig).toHaveBeenCalledTimes(1)
  })

  it('uses miniappChatEnabled on WeChat', () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    expect(resolveChatEnabled({ chatEnabled: true, webChatEnabled: true, miniappChatEnabled: false })).toBe(false)
    expect(resolveChatEnabled({ chatEnabled: false, webChatEnabled: false, miniappChatEnabled: true })).toBe(true)
  })
})
