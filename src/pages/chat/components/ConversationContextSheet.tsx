import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { agentApi, type ConversationContext } from '@/api/agent'
import { Button } from '@/components/ui/Button'
import { t } from '@/i18n'
import './ConversationContextSheet.scss'

interface Props {
  conversationId: number
  locked: boolean
  onClose: () => void
}

export function ConversationContextSheet({ conversationId, locked, onClose }: Props) {
  const [context, setContext] = useState<ConversationContext | null>(null)
  const [pending, setPending] = useState<'read' | 'write' | null>('read')
  const request = useRef<object | null>(null)
  const load = useCallback(async (compact = false) => {
    if (request.current) return
    const key = {}
    request.current = key
    setPending(compact ? 'write' : 'read')
    try {
      const data = await (compact ? agentApi.compactContext(conversationId) : agentApi.getContext(conversationId))
      if (request.current !== key) return
      setContext(data)
      if (data.compacted) void Taro.showToast({ title: t('chat.contextDone'), icon: 'none' })
    } catch (error) {
      if (request.current === key) void Taro.showToast({
        title: error instanceof Error ? error.message : t('ui.unableToSyncConversation'), icon: 'none',
      })
    } finally {
      if (request.current === key) {
        request.current = null
        setPending(null)
      }
    }
  }, [conversationId])
  useEffect(() => {
    void load()
    return () => { request.current = null }
  }, [load])
  const usage = context?.usage
  const busy = locked || context?.busy
  const writing = pending === 'write'
  return (
    <View className="chat-context-mask" onClick={() => { if (!writing) onClose() }}>
      <View className="chat-context-sheet" onClick={e => e.stopPropagation()}>
        <View className="chat-context-head">
          <Text>{t('chat.contextTitle')}</Text>
          <Button size="sm" variant="ghost" disabled={writing} onClick={onClose}>{t('chat.contextClose')}</Button>
        </View>
        <ScrollView scrollY className="chat-context-body">
          {context ? (
            <View className="chat-context-detail">
              <Text className="chat-context-label">{t('chat.contextLast')}</Text>
              {usage ? <>
                <Text>{t('chat.contextInput', { actual: usage.actual ?? '—', estimated: usage.estimated })}</Text>
                <Text>{t('chat.contextWindow', { window: usage.window, output: usage.output })}</Text>
              </> : <Text>{t('chat.contextNoUsage')}</Text>}
              <Text className="chat-context-label">{t('chat.contextSummary')}</Text>
              <Text selectable className="chat-context-summary">{context.summary || t('chat.contextEmpty')}</Text>
              <Text>{busy ? t('chat.contextBusy') : context.canCompact ? t('chat.contextHint') : t('chat.contextShort')}</Text>
            </View>
          ) : pending ? <Text>{t('ui.loading')}</Text> : null}
        </ScrollView>
        <View className="chat-context-actions">
          <Button size="sm" variant="secondary" loading={pending === 'read'} disabled={!!pending} onClick={() => void load()}>{context ? t('chat.contextRefresh') : t('ui.retry')}</Button>
          <Button size="sm" loading={writing} disabled={!!pending || busy || !context?.canCompact} onClick={() => void load(true)}>
            {t('chat.contextCompact')}
          </Button>
        </View>
      </View>
    </View>
  )
}
