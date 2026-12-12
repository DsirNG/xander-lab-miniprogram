import { useEffect, useState } from 'react'
import { Text, View } from '@tarojs/components'
import { t, useLocale } from '@/i18n'
import {
  formatActivityDuration,
  formatTracePayload,
  resolveToolLabel,
  type ToolTraceItem,
} from '../traceModel'

export function ActivityDuration({
  startedAt,
  durationMs,
  active = false,
}: {
  startedAt?: number | null
  durationMs?: number | null
  active?: boolean
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active || !startedAt) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active, startedAt])

  const elapsed =
    typeof durationMs === 'number' && Number.isFinite(durationMs)
      ? durationMs
      : startedAt
        ? Math.max(0, now - startedAt)
        : null
  if (elapsed === null) return null
  return <Text className="chat-trace-duration">{formatActivityDuration(elapsed)}</Text>
}

export function TraceCard({ trace }: { trace: ToolTraceItem }) {
  useLocale()
  const [open, setOpen] = useState(false)
  const active = trace.status === 'running'
  const toolName = resolveToolLabel(trace.tool, t)
  const summary =
    active && trace.message
      ? trace.message
      : active
        ? t('chat.toolUsing', { tool: toolName })
        : trace.status === 'done'
          ? t('chat.toolUsed', { tool: toolName })
          : toolName

  const statusText =
    trace.status === 'done'
      ? t('chat.toolSucceeded')
      : trace.status === 'error'
        ? t('chat.toolFailed')
        : trace.status === 'cancelled'
          ? t('chat.toolCancelled')
          : ''

  const argsText = formatTracePayload(trace.args)
  const resultText = formatTracePayload(trace.result)
  const expandable = Boolean(argsText || resultText)

  return (
    <View className={`chat-trace-card is-${trace.status}`}>
      <View
        className="chat-trace-header"
        role={expandable ? 'button' : undefined}
        ariaRole={expandable ? 'button' : undefined}
        onClick={() => {
          if (expandable) setOpen(previous => !previous)
        }}
      >
        <View className={`chat-trace-dot is-${trace.status}`} />
        <Text className="chat-trace-summary">{summary}</Text>
        {active ? (
          <ActivityDuration startedAt={trace.startedAt} durationMs={trace.durationMs} active />
        ) : (
          <View className="chat-trace-meta">
            {trace.durationMs != null ? <ActivityDuration durationMs={trace.durationMs} /> : null}
            {statusText ? <Text className={`chat-trace-status is-${trace.status}`}>{statusText}</Text> : null}
          </View>
        )}
        {expandable ? <Text className="chat-trace-chevron">{open ? '▾' : '▸'}</Text> : null}
      </View>
      {open && expandable ? (
        <View className="chat-trace-body">
          {argsText ? (
            <View className="chat-trace-section">
              <Text className="chat-trace-section-title">{t('chat.traceInput')}</Text>
              <Text className="chat-trace-code" selectable>
                {argsText}
              </Text>
            </View>
          ) : null}
          {resultText ? (
            <View className="chat-trace-section">
              <Text className="chat-trace-section-title">{t('chat.traceOutput')}</Text>
              <Text className="chat-trace-code" selectable>
                {resultText}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}
