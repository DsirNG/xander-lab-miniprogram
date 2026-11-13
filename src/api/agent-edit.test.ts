import { expect, it, vi } from 'vitest'
vi.mock('./http', () => ({ request: vi.fn(), requestEventStream: vi.fn(), uploadFile: vi.fn() }))
vi.mock('@/i18n', () => ({
  t: (key: string) => key,
  getLocale: () => 'zh',
  getReplyLanguage: () => 'auto',
}))
vi.mock('@/utils/timeZone', () => ({ getTimeZone: () => 'Asia/Shanghai' }))
import { request } from './http'
import { agentApi } from './agent'

it('forks at the selected user message using a stable retry key', async () => {
  await agentApi.forkConversation(7, 12, 'fork_request_12345', 'Edited message')
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations/7/fork', {
    method: 'POST',
    data: { messageId: 12, requestId: 'fork_request_12345', content: 'Edited message' },
  })
})
it('persists the new conversation title', async () => {
  await agentApi.renameConversation(7, 'New title')
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations/7/title', {
    method: 'POST',
    data: { title: 'New title' },
  })
})
