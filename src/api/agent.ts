import { t } from '@/i18n'
import { request, requestEventStream, uploadFile } from './http'
import type { AgentStreamEvent } from './agentSocket'
import { getLocale, getReplyLanguage } from '@/i18n'
import { getTimeZone } from '@/utils/timeZone'

export type AgentAttachment = {
  id?: number
  url: string
  name: string
  contentType: string
  size: number
  mediaAssetId?: number
}

export type ConversationStatus = 'ready' | 'running' | 'failed' | 'awaiting_approval'

export type AgentConversation = {
  id: number
  userId: number
  title: string
  status: ConversationStatus
  errorMessage?: string | null
  runVersion?: number | null
  clientTurnId?: string | null
  cancelRequested?: number
  isPinned?: number
  lastReadAt?: string | null
  lastCompletedAt?: string | null
  shareToken?: string | null
  planJson?: string | null
  createdAt: string
  updatedAt: string
}

export type AgentMessage = {
  id: number
  conversationId: number
  role: 'user' | 'assistant' | 'tool'
  kind: 'message' | 'thought' | 'answer' | 'tool_call' | 'tool_result' | 'artifact' | 'quiz' | 'plan' | 'compaction'
  runVersion?: number | null
  toolName?: string | null
  content: string
  attachments?: AgentAttachment[]
  createdAt: string
}

export type ConversationContext = {
  usage: { actual: number | null; estimated: number; window: number; output: number } | null
  summary: string | null
  compacted: boolean
  busy: boolean
  canCompact: boolean
}

export type ConversationSnapshot = {
  conversation: AgentConversation
  messages: AgentMessage[]
  workspaceResults?: Array<{ id: number; runVersion: number; dataContent: string; eventType?: string; createdAt?: string }>
}

export type AgentApproval = { id: number; conversationId: number; runVersion: number; toolName: string; status: string; summary?: { reason?: string; args?: unknown }; result?: unknown; errorMessage?: string }

/** 新消息直接读取 SSE；恢复已有轮次时用 WebSocket 重放持久化事件。 */

export const agentApi = {
  getConfig: () =>
    request<{
      chatEnabled: boolean
      webChatEnabled?: boolean
      miniappChatEnabled?: boolean
      miniappChatAdminEnabled?: boolean
      userMiniappChatEnabled?: boolean
    }>('/api/agent/config', { method: 'GET', optionalAuth: true }),
  listApprovals: (id: number) => request<AgentApproval[]>(`/api/agent/conversations/${id}/approvals`),
  decideApproval: (id: number, approvalId: number, approved: boolean, location?: { latitude: number; longitude: number }) =>
    request<AgentApproval>(`/api/agent/conversations/${id}/approvals/${approvalId}/decision`, { method: 'POST', data: { approved, location } }),
  renameConversation: (id: number, title: string) =>
    request<AgentConversation>(`/api/agent/conversations/${id}/title`, {
      method: 'POST',
      data: { title },
    }),
  forkConversation: (id: number, messageId: number, requestId: string, content: string) =>
    request<ConversationSnapshot>(`/api/agent/conversations/${id}/fork`, {
      method: 'POST',
      data: { messageId, requestId, content },
    }),
  uploadAttachment: (filePath: string) =>
    uploadFile<AgentAttachment>('/api/agent/conversations/attachments', filePath),
  listConversations: async (): Promise<AgentConversation[]> => {
    const result = await request<AgentConversation[] | { items: AgentConversation[] }>(
      '/api/agent/conversations',
      { method: 'GET' },
    )
    if (Array.isArray(result)) return result
    if (Array.isArray(result?.items)) return result.items
    throw new Error(t('ui.invalidConversationListResponse'))
  },
  listConversationPage: async (page = 1, search = '') => {
    const result = await request<
      AgentConversation[] | { items: AgentConversation[]; hasMore: boolean }
    >(`/api/agent/conversations?page=${page}&size=20&search=${encodeURIComponent(search)}`)
    if (Array.isArray(result)) return { items: result, hasMore: false }
    if (!Array.isArray(result?.items)) throw new Error(t('ui.invalidConversationListResponse'))
    return { items: result.items, hasMore: Boolean(result.hasMore) }
  },
  setPinned: (id: number, pinned: boolean) =>
    request<AgentConversation>(`/api/agent/conversations/${id}/pin`, {
      method: pinned ? 'POST' : 'DELETE',
    }),
  markRead: (id: number) =>
    request<AgentConversation>(`/api/agent/conversations/${id}/read`, { method: 'POST' }),
  createConversation: (content: string) =>
    request<ConversationSnapshot>('/api/agent/conversations', {
      method: 'POST',
      data: { content },
    }),
  getConversation: (id: number) => request<ConversationSnapshot>(`/api/agent/conversations/${id}`),
  getContext: (id: number) => request<ConversationContext>(`/api/agent/conversations/${id}/context`),
  compactContext: (id: number) => request<ConversationContext>(`/api/agent/conversations/${id}/context`, { method: 'POST' }),
  getMessages: (id: number) => request<AgentMessage[]>(`/api/agent/conversations/${id}/messages`),
  /** Start and consume the same SSE request; the first event is delivered before completion. */
  sendMessageStream: (
    id: number,
    content: string,
    attachments: AgentAttachment[] = [],
    onEvent: (event: AgentStreamEvent) => void,
    options?: { deepThinking?: boolean; clientTurnId?: string },
  ) =>
    requestEventStream(
      `/api/agent/conversations/${id}/messages/stream`,
      {
        method: 'POST',
        data: {
          content,
          attachments,
          ...(options?.clientTurnId ? { clientTurnId: options.clientTurnId } : {}),
          ...(options?.deepThinking ? { deepThinking: true } : {}),
          locale: getLocale(),
          replyLanguage: getReplyLanguage(),
          timeZone: getTimeZone(),
        },
      },
      onEvent,
    ),
  cancel: (id: number, runVersion: number) =>
    request<AgentConversation>(`/api/agent/conversations/${id}/cancel`, {
      method: 'POST',
      data: { runVersion },
    }),
  share: (id: number) =>
    request<string>(`/api/agent/conversations/${id}/share`, { method: 'POST' }),
}
