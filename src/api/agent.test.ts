import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('./http', () => ({ request: vi.fn(), requestEventStream: vi.fn(), uploadFile: vi.fn() }))
vi.mock('@tarojs/taro', () => ({
  default: { getStorageSync: () => '', getSystemInfoSync: () => ({ language: 'zh' }) },
}))

import { request, requestEventStream } from './http'
import { agentApi } from './agent'
import { setLocale, setReplyLanguage } from '@/i18n'
import { getTimeZone } from '@/utils/timeZone'

beforeEach(() => vi.mocked(request).mockReset())

it('extracts conversations from the paginated API response', async () => {
  const items = [{ id: 1, title: 'Conversation' }]
  vi.mocked(request).mockResolvedValue({ items, page: 1, size: 20, hasMore: false })
  expect(await agentApi.listConversations()).toEqual(items)
})

it('only requests manual compression through the selected conversation context endpoint', async () => {
  await agentApi.getContext(18)
  await agentApi.compactContext(18)
  expect(vi.mocked(request).mock.calls).toEqual([
    ['/api/agent/conversations/18/context'],
    ['/api/agent/conversations/18/context', { method: 'POST' }],
  ])
})

it('supports the legacy array response', async () => {
  vi.mocked(request).mockResolvedValue([])
  expect(await agentApi.listConversations()).toEqual([])
})

it.each([null, {}, { items: {} }])('rejects an invalid response: %j', async result => {
  vi.mocked(request).mockResolvedValue(result)
  await expect(agentApi.listConversations()).rejects.toThrow('会话列表响应格式错误')
})

it('sends language preferences separately from the original message', async () => {
  setLocale('en')
  setReplyLanguage('auto')
  const content = 'Explain this 中文 identifier'
  const onEvent = vi.fn()
  agentApi.sendMessageStream(7, content, [], onEvent)
  expect(requestEventStream).toHaveBeenCalledWith(
    '/api/agent/conversations/7/messages/stream',
    {
      method: 'POST',
      data: { content, attachments: [], locale: 'en', replyLanguage: 'auto', timeZone: getTimeZone() },
    },
    onEvent,
  )
  setLocale('zh')
})

it('uses the latest fixed reply language with Chinese UI and Chinese questions', () => {
  setLocale('zh')
  setReplyLanguage('en')
  agentApi.sendMessageStream(7, '你好，介绍一下你自己', [], vi.fn())
  expect(requestEventStream).toHaveBeenLastCalledWith(
    '/api/agent/conversations/7/messages/stream',
    expect.objectContaining({ data: expect.objectContaining({ locale: 'zh', replyLanguage: 'en' }) }),
    expect.any(Function),
  )
  setReplyLanguage('zh')
  agentApi.sendMessageStream(7, '继续', [], vi.fn())
  expect(requestEventStream).toHaveBeenLastCalledWith(
    '/api/agent/conversations/7/messages/stream',
    expect.objectContaining({ data: expect.objectContaining({ replyLanguage: 'zh' }) }),
    expect.any(Function),
  )
  setReplyLanguage('auto')
})

it('pins and unpins conversations using the existing server endpoints', async () => {
  vi.mocked(request).mockResolvedValue({ id: 7, isPinned: 1 })
  await agentApi.setPinned(7, true)
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations/7/pin', { method: 'POST' })
  await agentApi.setPinned(7, false)
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations/7/pin', { method: 'DELETE' })
})

it('supports paged server-side conversation search and read tracking', async () => {
  const items = [{ id: 3, title: 'Pinned', isPinned: 1 }]
  vi.mocked(request).mockResolvedValue({ items, hasMore: true })
  expect(await agentApi.listConversationPage(2, 'A&B')).toEqual({ items, hasMore: true })
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations?page=2&size=20&search=A%26B')
  await agentApi.markRead(3)
  expect(request).toHaveBeenLastCalledWith('/api/agent/conversations/3/read', { method: 'POST' })
})

it('includes deepThinking flag in stream request when enabled', () => {
  agentApi.sendMessageStream(7, 'Analyze this', [], vi.fn(), { deepThinking: true })
  expect(requestEventStream).toHaveBeenLastCalledWith(
    '/api/agent/conversations/7/messages/stream',
    expect.objectContaining({ data: expect.objectContaining({ deepThinking: true }) }),
    expect.any(Function),
  )
})

it('binds the submit and stop requests to the originating turn', () => {
  const clientTurnId = 'turn_1234567890123456'
  agentApi.sendMessageStream(7, 'continue', [], vi.fn(), { clientTurnId })
  expect(requestEventStream).toHaveBeenLastCalledWith(
    '/api/agent/conversations/7/messages/stream',
    expect.objectContaining({ data: expect.objectContaining({ clientTurnId }) }),
    expect.any(Function),
  )
  agentApi.cancel(7, 12)
  expect(request).toHaveBeenCalledWith('/api/agent/conversations/7/cancel', {
    method: 'POST',
    data: { runVersion: 12 },
  })
})
