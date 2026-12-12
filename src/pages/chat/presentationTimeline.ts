import type { AgentMessage } from '@/api/agent'
import { presentationResult, presentationTools, presentationSupportTools } from '@/api/presentation'
import { objectPayload } from './resultCardModel'
export type PresentationReply = AgentMessage & {
  presentationDeliveries?: AgentMessage[]
  presentationProgress?: string
}
export function arrangePresentations(
  entries: AgentMessage[],
  activeVersion: number | null = null,
): PresentationReply[] {
  const output: PresentationReply[] = [],
    pending = new Map<string, AgentMessage>()
  let answer = -1
  let version: number | null = null
  let lastProgressText = ''
  const flush = () => {
    if (pending.size && (activeVersion === null || version !== activeVersion)) {
      if (answer < 0) {
        answer = output.length
        const first = [...pending.values()][0]
        output.push({
          ...first,
          id: first.id - 1000000000,
          role: 'assistant',
          kind: 'answer',
          content: '',
        })
      }
      output[answer] = { ...output[answer], presentationDeliveries: [...pending.values()] }
    }
    pending.clear()
    answer = -1
    lastProgressText = ''
  }
  for (const entry of entries) {
    if (
      entry.role === 'user' ||
      (version !== null && entry.runVersion != null && entry.runVersion !== version)
    )
      flush()
    if (entry.runVersion != null) version = entry.runVersion
    const payload = objectPayload(entry.content),
      tool = String(entry.toolName || payload.tool || '')
    if (presentationTools.has(tool) && entry.kind === 'tool_call') continue
    if (presentationSupportTools.has(tool)) {
      if (entry.kind === 'tool_result' && tool === 'report_presentation_progress') {
        const result = objectPayload(payload.result || payload),
          data = objectPayload(result.data || result)
        const progressText = typeof data.message === 'string' ? data.message.trim() : ''
        if (progressText && progressText !== lastProgressText) {
          lastProgressText = progressText
          output.push({ ...entry, presentationProgress: progressText })
        }
      }
      continue
    }
    const deck = presentationTools.has(tool) ? presentationResult(payload) : null
    if (deck) {
      pending.set(deck.deck.title?.trim() || deck.id, entry)
      continue
    }
    output.push(entry)
    if (entry.role === 'assistant' && ['answer', 'message'].includes(entry.kind))
      answer = output.length - 1
  }
  flush()
  return output
}
