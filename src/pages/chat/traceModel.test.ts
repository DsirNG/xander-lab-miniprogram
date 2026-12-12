import { describe, expect, it, vi } from 'vitest'
vi.mock('@tarojs/taro', () => ({ default: {} }))
import type { AgentMessage } from '@/api/agent'
import { buildToolCallTraceMap, formatActivityDuration, traceStatusFromPayload } from './traceModel'

const msg = (id: number, kind: AgentMessage['kind'], toolName: string, content: string): AgentMessage => ({
  id,
  conversationId: 1,
  role: kind === 'tool_call' || kind === 'tool_result' ? 'tool' : 'assistant',
  kind,
  toolName,
  content,
  createdAt: '2026-12-10T00:00:00Z',
})

describe('traceModel', () => {
  it('formats elapsed activity durations cleanly', () => {
    expect(formatActivityDuration(0)).toBe('0s')
    expect(formatActivityDuration(9500)).toBe('9s')
    expect(formatActivityDuration(65000)).toBe('1m 5s')
  })

  it('derives trace status from payload', () => {
    expect(traceStatusFromPayload({ ok: true })).toBe('done')
    expect(traceStatusFromPayload({ ok: false })).toBe('error')
    expect(traceStatusFromPayload({ cancelled: true })).toBe('cancelled')
    expect(traceStatusFromPayload({ result: { error: 'boom' } })).toBe('error')
  })

  it('pairs tool_call and tool_result in order and skips image/artifact tools', () => {
    const map = buildToolCallTraceMap([
      msg(1, 'tool_call', 'search_web', JSON.stringify({ tool: 'search_web', args: { query: 'taro' } })),
      msg(2, 'tool_result', 'search_web', JSON.stringify({ tool: 'search_web', ok: true, result: { count: 3 } })),
      msg(3, 'tool_call', 'run_python', JSON.stringify({ tool: 'run_python', args: { code: '1/0' } })),
      msg(4, 'tool_result', 'run_python', JSON.stringify({ tool: 'run_python', ok: false, error: 'ZeroDivision' })),
      msg(5, 'tool_call', 'image_generate', JSON.stringify({ tool: 'image_generate' })),
    ])

    expect(map.get(1)).toMatchObject({ tool: 'search_web', status: 'done', args: { query: 'taro' } })
    expect(map.get(3)).toMatchObject({ tool: 'run_python', status: 'error' })
    expect(map.has(5)).toBe(false)
  })
})
