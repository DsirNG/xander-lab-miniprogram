import type { AgentMessage } from '@/api/agent'
import { presentationSupportTools, presentationTools } from '@/api/presentation'
import { isImageTool } from './imageMessage'
import { objectPayload } from './resultCardModel'

export type TraceStatus = 'running' | 'done' | 'error' | 'cancelled'

export type ToolTraceItem = {
  id: number | string
  tool: string
  status: TraceStatus
  args?: unknown
  result?: unknown
  message?: string
  startedAt?: number | null
  durationMs?: number | null
}

const ARTIFACT_TOOLS = new Set(['emit_artifact', 'generate_document', 'convert_document'])

export function formatActivityDuration(durationMs?: number | null): string {
  const totalSeconds = Math.max(0, Math.floor((durationMs || 0) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`
}

export function traceStatusFromPayload(payload: Record<string, unknown>): TraceStatus {
  if (payload.cancelled) return 'cancelled'
  const inner = objectPayload(payload.result)
  const data = objectPayload(inner.data)
  if (
    payload.ok === false ||
    inner.ok === false ||
    data.ok === false ||
    Boolean(payload.error || inner.error || data.error)
  ) {
    return 'error'
  }
  return 'done'
}

export function formatTracePayload(value: unknown, maxLength = 2400): string {
  if (value == null) return ''
  let text = ''
  if (typeof value === 'string') {
    text = value.trim()
  } else {
    try {
      text = JSON.stringify(value, null, 2)
    } catch {
      text = String(value)
    }
  }
  if (!text || text === '{}' || text === '[]') return ''
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

/**
 * Resolves a human-friendly tool label key under `chat.tools.*` or falls back
 * to the raw tool name. Avoids exposing raw internal identifiers where possible.
 */
export function resolveToolLabel(
  tool: string,
  translate: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (!tool) return translate('ui.internalTool')
  if (tool === 'search_web') return translate('chat.webSearch')
  if (tool === 'read_webpage') return translate('chat.webRead')
  if (tool === 'read_audio') return translate('chat.audioRead')
  if (tool === 'transcribe_music') return translate('chat.musicTranscribe')
  if (tool === 'run_python') return translate('chat.codeSandbox')
  if (presentationTools.has(tool) || presentationSupportTools.has(tool)) {
    return translate('ppt.processing')
  }
  return tool
}

/**
 * Matches persisted `tool_call` messages with their corresponding `tool_result`
 * in the same turn so each `tool_call` can render an accurate status and
 * collapsible detail view without duplicating or hiding specialized result cards.
 */
export function buildToolCallTraceMap(messages: AgentMessage[]): Map<number, ToolTraceItem> {
  const map = new Map<number, ToolTraceItem>()
  const openByTool = new Map<string, number[]>()

  for (const message of messages) {
    if (message.role === 'user') {
      openByTool.clear()
      continue
    }
    if (message.kind !== 'tool_call' && message.kind !== 'tool_result') continue
    const payload = objectPayload(message.content)
    const tool = String(payload.tool || message.toolName || '')
    if (isImageTool(tool) || ARTIFACT_TOOLS.has(tool)) continue

    if (message.kind === 'tool_call') {
      map.set(message.id, {
        id: message.id,
        tool,
        status: 'done',
        args: payload.args ?? null,
      })
      const queue = openByTool.get(tool) || []
      queue.push(message.id)
      openByTool.set(tool, queue)
    } else if (message.kind === 'tool_result') {
      const queue = openByTool.get(tool)
      const callId = queue?.shift()
      if (callId != null) {
        const existing = map.get(callId)
        if (existing) {
          map.set(callId, {
            ...existing,
            status: traceStatusFromPayload(payload),
            result: payload.result ?? payload,
          })
        }
      }
    }
  }

  return map
}
