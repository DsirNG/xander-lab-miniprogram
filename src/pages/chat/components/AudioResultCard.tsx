import { useState } from 'react'
import { Text, View } from '@tarojs/components'
import { t, useLocale } from '@/i18n'
import { parseAudioToolResult } from '../audioTools'

export function AudioResultCard({ tool, result }: { tool: string; result: unknown }) {
  useLocale()
  const parsed = parseAudioToolResult(tool, result)
  const [open, setOpen] = useState(false)

  if (parsed.failed) {
    return (
      <View className="chat-audio-card is-error">
        <Text className="chat-audio-title">
          {tool === 'transcribe_music' ? t('chat.musicTranscribe') : t('chat.audioRead')}
        </Text>
        <Text className="interactive-card-error">{parsed.error || t('agentCards.failed')}</Text>
      </View>
    )
  }

  if (parsed.kind === 'music') {
    const chips = [
      parsed.estimatedKey,
      parsed.tempoBpm ? `${parsed.tempoBpm} BPM` : '',
      parsed.timeSignature,
      parsed.pitchRange,
      parsed.measureCount != null ? t('chat.musicMeasures', { count: parsed.measureCount }) : '',
    ].filter(Boolean)

    return (
      <View className="chat-audio-card">
        <View className="chat-audio-header">
          <Text className="chat-audio-title">{parsed.name || t('chat.musicTranscribe')}</Text>
        </View>
        {chips.length > 0 ? (
          <View className="chat-audio-chips">
            {chips.map((chip, index) => (
              <Text key={index} className="chat-audio-chip">
                {chip}
              </Text>
            ))}
          </View>
        ) : null}
        {parsed.chordsByBar.length > 0 ? (
          <Text className="chat-audio-body" selectable>
            {parsed.chordsByBar.join(' | ')}
          </Text>
        ) : null}
      </View>
    )
  }

  const hasDetail = Boolean(parsed.transcript || parsed.acousticAnalysis)
  const metaParts = [parsed.durationText, parsed.detectedLanguage].filter(Boolean)

  return (
    <View className="chat-audio-card">
      <View
        className="chat-audio-header"
        role={hasDetail ? 'button' : undefined}
        ariaRole={hasDetail ? 'button' : undefined}
        onClick={() => {
          if (hasDetail) setOpen(previous => !previous)
        }}
      >
        <Text className="chat-audio-title">{parsed.name || t('chat.audioRead')}</Text>
        {metaParts.length > 0 ? <Text className="chat-audio-meta">{metaParts.join(' · ')}</Text> : null}
        {hasDetail ? <Text className="chat-trace-chevron">{open ? '▾' : '▸'}</Text> : null}
      </View>
      {parsed.note ? <Text className="chat-audio-meta">{parsed.note}</Text> : null}
      {open && parsed.transcript ? (
        <View className="chat-audio-section">
          <Text className="chat-trace-section-title">{t('chat.audioTranscript')}</Text>
          <Text className="chat-audio-body" selectable>
            {parsed.transcript}
          </Text>
        </View>
      ) : null}
      {open && parsed.acousticAnalysis ? (
        <View className="chat-audio-section">
          <Text className="chat-trace-section-title">{t('chat.audioAnalysis')}</Text>
          <Text className="chat-audio-body" selectable>
            {parsed.acousticAnalysis}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
