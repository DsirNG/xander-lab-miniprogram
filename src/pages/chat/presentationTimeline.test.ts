import { expect, it, vi } from 'vitest'
vi.mock('@tarojs/taro', () => ({
  default: { getStorageSync: () => '', getSystemInfoSync: () => ({}) },
}))
import { arrangePresentations } from './presentationTimeline'
import type { AgentMessage } from '@/api/agent'
const message = (
  id: number,
  kind: AgentMessage['kind'],
  content: string,
  runVersion = 1,
): AgentMessage => ({
  id,
  kind,
  content,
  runVersion,
  role: kind === 'message' ? 'user' : kind === 'answer' ? 'assistant' : 'tool',
  conversationId: 7,
  createdAt: '',
})
const result = (id: number, version = 1) =>
  message(
    id,
    'tool_result',
    JSON.stringify({
      tool: 'get_presentation',
      result: {
        id: 'a'.repeat(32),
        status: 'completed',
        version,
        deck: { title: 'Product', slides: [{}] },
      },
    }),
    version,
  )
it('attaches only the latest result inside the final reply', () => {
  const rows = arrangePresentations([
    message(1, 'message', 'Create'),
    result(2),
    result(3),
    message(4, 'answer', 'Done'),
  ])
  expect(rows.map(row => row.id)).toEqual([1, 4])
  expect(rows[1].presentationDeliveries?.map(row => row.id)).toEqual([3])
})
it('retains earlier replies and hides delivery for the active turn', () => {
  const rows = arrangePresentations(
    [
      message(1, 'message', 'Create'),
      result(2),
      message(3, 'answer', 'Done'),
      message(4, 'message', 'Revise', 2),
      result(5, 2),
    ],
    2,
  )
  expect(rows.map(row => row.id)).toEqual([1, 3, 4])
  expect(rows[1].presentationDeliveries).toHaveLength(1)
})
it('restores delivery even for legacy records without a run version', () => {
  const input = [result(2), message(3, 'answer', 'Done')].map(row => ({ ...row, runVersion: null }))
  expect(arrangePresentations(input)[0].presentationDeliveries).toHaveLength(1)
})
it('shows progress without an internal support tool card', () => {
  const progress = message(
    2,
    'tool_result',
    JSON.stringify({
      tool: 'report_presentation_progress',
      result: { ok: true, data: { message: 'Checking slides' } },
    }),
  )
  expect(arrangePresentations([progress], 1)[0].presentationProgress).toBe('Checking slides')
})
it('does not move a tool-only delivery into the following user request', () => {
  const rows = arrangePresentations([result(2), message(3, 'message', 'Next', 2)])
  expect(rows[0].role).toBe('assistant')
  expect(rows[0].presentationDeliveries).toHaveLength(1)
  expect(rows[1].id).toBe(3)
})
