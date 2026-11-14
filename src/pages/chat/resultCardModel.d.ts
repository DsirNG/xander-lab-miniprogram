import type { AgentMessage, ConversationSnapshot } from '@/api/agent'
export type CardAction = { key: string; id: string; kind: string }
export type CardRow = {
  id: string
  title: string
  description: string
  status: string
  fields: { key: string; value: string }[]
  topics: string[]
  actions: CardAction[]
}
export function objectPayload(raw: unknown): Record<string, any>
export function resultCardModel(
  tool: string,
  raw: unknown,
): {
  statusLabel: string
  notice: string
  family: string
  failed: boolean
  partial: boolean
  error: string
  rows: CardRow[]
  summary: { key: string; value: string }[]
  empty: boolean
  tool: string
}
export function safeExternalUrl(raw: unknown): string
export const CARD_TOOLS: Record<string, string>
export function isReplayedCard(messages: AgentMessage[], step: unknown): boolean
export function resultMessageKey(message: AgentMessage): string
export function upsertResultMessages(messages: AgentMessage[], incoming: AgentMessage[]): AgentMessage[]
export function restoreResultMessages(
  messages: AgentMessage[],
  events: ConversationSnapshot['workspaceResults'],
  conversationId: number,
): AgentMessage[]

export function cardFieldValue(field: { key: string; value: string }, translate: (key: string) => string): string;
