import { describe, expect, it } from 'vitest'
import type { AgentMessage } from '@/api/agent'
import { parsePlanSteps, reconcilePlanTimeline } from './planTimeline'
const steps = (status = 'PENDING') => [
  { title: 'Write article', status },
  { title: 'Save draft', status: 'PENDING' },
]
const msg = (
  id: number,
  runVersion: number,
  kind: AgentMessage['kind'],
  content = '',
): AgentMessage => ({
  id,
  conversationId: 7,
  runVersion,
  role: kind === 'message' ? 'user' : 'assistant',
  kind,
  content,
  createdAt: '',
})
describe('plan timeline', () => {
  it('reads persisted arrays, live arrays and legacy wrappers without accepting invalid steps', () => {
    expect(parsePlanSteps(JSON.stringify(steps()))).toEqual(steps())
    expect(parsePlanSteps({ items: steps() })).toEqual(steps())
    expect(parsePlanSteps([{ title: '' }, null, { title: 'Valid' }])).toEqual([
      { title: 'Valid', status: 'PENDING' },
    ])
    expect(parsePlanSteps('{bad')).toEqual([])
  })
  it('updates one plan at its original position and keeps the next user turn after it', () => {
    const result = reconcilePlanTimeline([
      msg(1, 1, 'message'),
      msg(2, 1, 'plan', JSON.stringify(steps())),
      msg(3, 1, 'answer', 'Writing'),
      msg(4, 1, 'plan', JSON.stringify(steps('DONE'))),
      msg(5, 2, 'message'),
    ])
    expect(result.map(row => row.id)).toEqual([1, 2, 3, 5])
    expect(parsePlanSteps(result[1].content)[0].status).toBe('DONE')
  })
  it('keeps plans from separate runs and conversations independent', () => {
    const result = reconcilePlanTimeline(
      [msg(1, 1, 'plan', JSON.stringify(steps())), msg(2, 2, 'plan', JSON.stringify(steps()))],
      { conversationId: 7, runVersion: 2, value: steps('IN_PROGRESS') },
    )
    expect(result).toHaveLength(2)
    expect(parsePlanSteps(result[0].content)[0].status).toBe('PENDING')
    expect(parsePlanSteps(result[1].content)[0].status).toBe('IN_PROGRESS')
  })
  it('inserts a new live plan before the current assistant output, after the user message', () => {
    const result = reconcilePlanTimeline(
      [msg(1, 1, 'answer', 'Previous'), msg(2, 2, 'message'), msg(3, 2, 'thought', 'Thinking')],
      { conversationId: 7, runVersion: 2, value: steps() },
    )
    expect(result.map(row => row.kind)).toEqual(['answer', 'message', 'plan', 'thought'])
    expect(
      reconcilePlanTimeline(result, { conversationId: 7, runVersion: 2, value: steps('DONE') }).map(
        row => row.id,
      ),
    ).toEqual(result.map(row => row.id))
  })
  it('does not invent progress or reuse a stale conversation footer', () => {
    expect(reconcilePlanTimeline([msg(1, 3, 'message')])).toHaveLength(1)
    expect(reconcilePlanTimeline([], { conversationId: 7, runVersion: 0, value: steps() })).toEqual(
      [],
    )
  })
})

it('puts the plan above recovered tool cards in its own run only', () => {
  const messages = [
    msg(1, 1, 'message'),
    msg(-20, 1, 'tool_result', '{}'),
    msg(3, 1, 'plan', JSON.stringify(steps('DONE'))),
    msg(4, 2, 'message'),
  ]
  expect(reconcilePlanTimeline(messages).map(message => message.kind)).toEqual([
    'message',
    'plan',
    'tool_result',
    'message',
  ])
})
