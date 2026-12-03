import { useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Button } from '@/components/ui/Button'
import { FileArtifactIcon } from '@/components/FileArtifactIcon'
import { usePresentation } from '@/hooks/usePresentation'
import { openPresentation, presentationResult } from '@/api/presentation'
import { t, useLocale } from '@/i18n'
import './InteractiveCards.scss'
export function PresentationCard({ result }: { result: unknown }) {
  const initial = presentationResult(result)
  return initial ? (
    <LiveCard id={initial.id} title={initial.deck.title} />
  ) : (
    <Text>{t('ppt.failed')}</Text>
  )
}
function LiveCard({ id, title }: { id: string; title: string }) {
  useLocale()
  const { data, error, reload } = usePresentation(id),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    lock = useRef(false)
  const open = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setFailed(false)
    try {
      await openPresentation(id)
    } catch {
      setFailed(true)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <View className="interactive-card ppt-card">
      <View
        className="interactive-file-heading"
        ariaRole="button"
        ariaLabel={t('ppt.preview')}
        onClick={() => Taro.navigateTo({ url: `/pages/presentation/index?id=${id}` })}
      >
        <FileArtifactIcon format="pptx" />
        <View className="interactive-file-name">
          <Text className="interactive-card-title">{data?.deck.title || title}</Text>
          <Text className="interactive-card-meta">{t('ppt.editable')}</Text>
        </View>
      </View>
      <Text className="interactive-card-description">
        {data ? t(`ppt.status.${data.status}`) : t('ppt.loading')}
        {data
          ? ` · ${t('ppt.saved', { count: data.deck.slides.length, version: data.version })}`
          : ''}
      </Text>
      {data?.status === 'failed' ? (
        <Text className="interactive-card-error">{data.error || t('ppt.failed')}</Text>
      ) : null}
      {error || failed ? (
        <Text className="interactive-card-error">{t('ppt.syncFailed')}</Text>
      ) : null}
      <View className="interactive-card-actions">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => Taro.navigateTo({ url: `/pages/presentation/index?id=${id}` })}
        >
          {t('ppt.preview')}
        </Button>
        {data?.status === 'completed' ? (
          <Button size="sm" loading={busy} disabled={busy} onClick={open}>
            {t('ppt.download')}
          </Button>
        ) : null}
        {error || failed ? (
          <Button size="sm" variant="ghost" onClick={reload}>
            {t('ppt.refresh')}
          </Button>
        ) : null}
      </View>
    </View>
  )
}
