import type { AgentMessage } from '@/api/agent'

export type PlanStep = { title: string; status: string; note?: string }
/** The persisted API uses an array; older clients also emitted an items wrapper. */
export function parsePlanSteps(value: unknown): PlanStep[] {
  let parsed = value
  try {
    if (typeof parsed === 'string') parsed = JSON.parse(parsed)
  } catch {
    return []
  }
  const items = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  return items
    .filter(item => item && typeof item.title === 'string' && item.title.trim())
    .map(item => ({
      title: item.title,
      status: ['PENDING', 'IN_PROGRESS', 'DONE', 'DROPPED'].includes(item.status)
        ? item.status
        : 'PENDING',
      ...(typeof item.note === 'string' ? { note: item.note } : {}),
    }))
}

/** Keep each run's latest progress at its first plan position, never at the conversation footer. */
export function reconcilePlanTimeline(
  messages: AgentMessage[],
  live?: { conversationId: number; runVersion: number; value: unknown },
): AgentMessage[] {
  const timeline: AgentMessage[] = []
  const positions = new Map<string, number>()
  for (const message of messages) {
    if (message.kind !== 'plan') {
      timeline.push(message)
      continue
    }
    if (!parsePlanSteps(message.content).length) continue
    const key =
      message.runVersion == null
        ? 'legacy:' + message.id
        : message.conversationId + ':' + message.runVersion
    const position = positions.get(key)
    if (position == null) {
      positions.set(key, timeline.length)
      timeline.push(message)
    } else timeline[position] = { ...message, id: timeline[position].id }
  }
  if (live && live.runVersion > 0 && parsePlanSteps(live.value).length) {
    const key = live.conversationId + ':' + live.runVersion
    const position = positions.get(key)
    const content = JSON.stringify(parsePlanSteps(live.value))
    if (position != null) timeline[position] = { ...timeline[position], content }
    else {
      const firstAssistant = timeline.findIndex(
        message =>
          message.role !== 'user' &&
          message.conversationId === live.conversationId &&
          message.runVersion === live.runVersion,
      )
      timeline.splice(firstAssistant < 0 ? timeline.length : firstAssistant, 0, {
        id: -(1000000000 + live.runVersion),
        conversationId: live.conversationId,
        runVersion: live.runVersion,
        role: 'assistant',
        kind: 'plan',
        content,
        createdAt: '',
      })
    }
  }
  // Result replay can prepend recovered tools before an existing plan. Keep the plan
  // at the head of its assistant turn, including after a reconnect or snapshot swap.
  for (const plan of timeline.filter(
    message => message.kind === 'plan' && message.runVersion != null,
  )) {
    const current = timeline.indexOf(plan)
    const first = timeline.findIndex(
      message =>
        message.role !== 'user' &&
        message.conversationId === plan.conversationId &&
        message.runVersion === plan.runVersion,
    )
    if (first >= 0 && first < current) {
      timeline.splice(current, 1)
      timeline.splice(first, 0, plan)
    }
  }
  return timeline
}
