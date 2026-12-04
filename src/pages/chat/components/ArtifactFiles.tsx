import { useRef, useState } from 'react'
import { Image, Text, View } from '@tarojs/components'
import { FileArtifactIcon } from '@/components/FileArtifactIcon'
import { Button } from '@/components/ui/Button'
import { t, useLocale } from '@/i18n'
import {
  detectArtifactKind,
  formatByteSize,
  getFileBaseName,
  getFileExtension,
  isDocumentExtension,
  openArtifactPreview,
  openOrShareArtifactFile,
  svgToDataUri,
  type ArtifactFile,
  type ArtifactPayload,
} from '@/utils/artifactPreview'
import { objectPayload, safeExternalUrl } from '../resultCardModel'
import './InteractiveCards.scss'

export function parseArtifact(message: { kind: string; content: string }): ArtifactPayload | null {
  if (message.kind !== 'artifact') return null
  const parsed = objectPayload(message.content)
  const value = objectPayload(parsed.artifact || parsed)
  if (!Array.isArray(value.files)) return null
  const files = value.files
    .filter((item: unknown) => item && typeof item === 'object')
    .map((item: Record<string, unknown>) => ({
      path: String(item.path || 'file.txt'),
      content: typeof item.content === 'string' ? item.content : '',
      url: safeExternalUrl(item.url),
      contentType: typeof item.contentType === 'string' ? item.contentType : undefined,
    }))
    .filter((item: ArtifactFile) => item.content || item.url)
  return files.length
    ? {
        name: typeof value.name === 'string' ? value.name : undefined,
        summary: typeof value.summary === 'string' ? value.summary : undefined,
        format: typeof value.format === 'string' ? value.format : undefined,
        files,
      }
    : null
}

/** Compact App-style delivery card; tapping opens the full-screen native preview page. */
export function ArtifactFiles({ artifact }: { artifact: ArtifactPayload }) {
  useLocale()
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [thumbFailed, setThumbFailed] = useState(false)
  const lock = useRef(false)
  const file = artifact.files[Math.min(selected, artifact.files.length - 1)]
  if (!file) return null

  const ext = getFileExtension(file.path)
  const isDoc = isDocumentExtension(ext)
  const kind = detectArtifactKind(file)
  const fileName = getFileBaseName(file.path)
  const svgThumb = kind === 'svg' && file.content ? svgToDataUri(file.content) : ''
  const thumbSrc = kind === 'svg' ? svgThumb : kind === 'image' ? file.url || '' : ''

  const metaParts: string[] = []
  if (ext) metaParts.push(ext.toUpperCase())
  if (file.content) metaParts.push(formatByteSize(file.content))
  if (artifact.files.length > 1) {
    metaParts.push(t('agentCards.fileCount', { count: artifact.files.length }))
  }

  const openFullPreview = () => {
    void openArtifactPreview(artifact, selected)
  }

  const open = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(false)
    try {
      await openOrShareArtifactFile(file)
    } catch {
      setError(true)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <View className="interactive-card artifact-delivery-card">
      <View
        className="artifact-card-hero"
        ariaRole="button"
        ariaLabel={t('agentCards.fullPreview')}
        onClick={openFullPreview}
      >
        <FileArtifactIcon filename={file.path} format={artifact.format} size={46} />
        <View className="artifact-card-info">
          <Text className="interactive-card-title interactive-file-name">
            {artifact.name || fileName}
          </Text>
          <Text className="interactive-card-meta">
            {metaParts.join(' · ') || file.contentType || ext}
          </Text>
        </View>
        <Text className="artifact-card-chevron">›</Text>
      </View>

      {thumbSrc && !thumbFailed ? (
        <View className="artifact-inline-thumb" onClick={openFullPreview}>
          <Image
            className="artifact-inline-thumb-img"
            src={thumbSrc}
            mode="aspectFit"
            onError={() => setThumbFailed(true)}
          />
        </View>
      ) : null}

      {artifact.summary ? (
        <Text className="interactive-card-description artifact-card-summary">
          {artifact.summary}
        </Text>
      ) : null}

      {artifact.files.length > 1 ? (
        <View className="interactive-card-actions artifact-pill-row">
          {artifact.files.map((item, index) => (
            <Button
              size="sm"
              key={item.path}
              variant={index === selected ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setSelected(index)
                setError(false)
                setThumbFailed(false)
              }}
            >
              <View className="interactive-file-heading">
                <FileArtifactIcon filename={item.path} format={artifact.format} size={20} />
                <Text className="interactive-file-name">{item.path}</Text>
              </View>
            </Button>
          ))}
        </View>
      ) : null}

      <View className="interactive-card-actions">
        {!isDoc ? (
          <Button size="sm" variant="primary" onClick={openFullPreview}>
            {t('agentCards.fullPreview')}
          </Button>
        ) : null}
        <Button
          size="sm"
          variant={isDoc ? 'primary' : 'secondary'}
          loading={busy}
          disabled={busy || (isDoc && !file.url)}
          onClick={open}
        >
          {t(isDoc ? 'agentCards.open' : 'agentCards.shareFile')}
        </Button>
      </View>

      {error || (isDoc && !file.url) ? (
        <Text className="interactive-card-error">{t('agentCards.fileFailed')}</Text>
      ) : null}
    </View>
  )
}
