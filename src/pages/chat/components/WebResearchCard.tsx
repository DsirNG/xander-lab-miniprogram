import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { t, useLocale } from '@/i18n'
import { webResearchResult } from '../webResearch'

export function WebResearchCard({ tool, result }: { tool: string; result: unknown }) {
  useLocale()
  const parsed = webResearchResult(result)
  const [open, setOpen] = useState(false)

  if (!parsed.failed && parsed.sources.length === 0) return null

  const title = parsed.failed
    ? t('chat.webResearchFailed')
    : tool === 'read_webpage'
      ? t('chat.webReadDone')
      : t('chat.webResearchSources', { count: parsed.sources.length })

  const copyUrl = (url: string) => {
    void Taro.setClipboardData({ data: url })
  }

  return (
    <View className={`chat-research-card ${parsed.failed ? 'is-error' : ''}`}>
      <View
        className="chat-research-header"
        role="button"
        ariaRole="button"
        onClick={() => {
          if (parsed.sources.length > 0) setOpen(previous => !previous)
        }}
      >
        <Text className="chat-research-title">{title}</Text>
        {parsed.query ? <Text className="chat-research-query">{parsed.query}</Text> : null}
        {parsed.sources.length > 0 ? (
          <Text className="chat-trace-chevron">{open ? '▾' : '▸'}</Text>
        ) : null}
      </View>
      {open && parsed.sources.length > 0 ? (
        <View className="chat-research-list">
          {parsed.sources.map(source => (
            <View
              key={source.sourceId}
              className="chat-research-item"
              role="button"
              ariaRole="button"
              onClick={() => copyUrl(source.url)}
            >
              <Text className="chat-research-item-title">{source.title}</Text>
              <Text className="chat-research-item-host">
                {source.hostname} · {t('agentCards.copyLink')}
              </Text>
              {source.snippet ? (
                <Text className="chat-research-item-snippet">{source.snippet}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
