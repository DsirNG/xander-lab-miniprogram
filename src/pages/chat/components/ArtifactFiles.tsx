import { useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { FileArtifactIcon } from '@/components/FileArtifactIcon'
import { Button } from '@/components/ui/Button'
import { Markdown } from '@/components/Markdown'
import { t, useLocale } from '@/i18n'
import { objectPayload, safeExternalUrl } from '../resultCardModel'
import './InteractiveCards.scss'

type ArtifactFile = { path: string; content: string; contentType?: string; url?: string }
type Artifact = { name?: string; summary?: string; format?: string; files: ArtifactFile[] }

export function parseArtifact(message: { kind: string; content: string }): Artifact | null {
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

/** Each file keeps its own copy/preview/download controls, including multi-file deliveries. */
export function ArtifactFiles({ artifact }: { artifact: Artifact }) {
  useLocale()
  const [selected, setSelected] = useState(0)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const lock = useRef(false)
  const file = artifact.files[Math.min(selected, artifact.files.length - 1)]
  if (!file) return null
  const ext = file.path.split('.').pop()?.toLowerCase() || ''
  const document = ['docx', 'pdf', 'doc', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)
  const open = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(false)
    try {
      let path = ''
      if (file.url) {
        const downloaded = await Taro.downloadFile({ url: file.url })
        if (downloaded.statusCode !== 200 || !downloaded.tempFilePath) throw new Error('download')
        path = downloaded.tempFilePath
      } else {
        // A binary extension is never enough to turn text into a valid Office/PDF document.
        if (document) throw new Error('binary-document-missing')
        const name = file.path
          .split('/')
          .pop()!
          .replace(/[^\w.\-\u3400-\u9fff]/g, '_')
        path = `${Taro.env.USER_DATA_PATH}/artifact-${Date.now()}-${name}`
        const fs = Taro.getFileSystemManager()
        await new Promise<void>((resolve, reject) =>
          fs.writeFile({
            filePath: path,
            data: file.content,
            encoding: 'utf8',
            success: () => resolve(),
            fail: reject,
          }),
        )
      }
      if (document)
        await Taro.openDocument({ filePath: path, fileType: ext as 'pdf' | 'docx', showMenu: true })
      else if (typeof Taro.shareFileMessage === 'function')
        await Taro.shareFileMessage({ filePath: path, fileName: file.path.split('/').pop() })
      else await Taro.setClipboardData({ data: file.content || file.url || '' })
    } catch {
      setError(true)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <View className="interactive-card">
      <View className="interactive-file-heading">
        <FileArtifactIcon filename={file.path} format={artifact.format} />
        <Text className="interactive-card-title interactive-file-name">
          {artifact.name || file.path}
        </Text>
      </View>
      {artifact.summary ? (
        <Text className="interactive-card-description">{artifact.summary}</Text>
      ) : null}
      <View className="interactive-card-actions">
        {artifact.files.map((item, index) => (
          <Button
            size="sm"
            key={item.path}
            variant={index === selected ? 'primary' : 'secondary'}
            disabled={busy}
            onClick={() => {
              setSelected(index)
              setError(false)
              setPreview(false)
            }}
          >
            <View className="interactive-file-heading">
              <FileArtifactIcon filename={item.path} format={artifact.format} size={28} />
              <Text className="interactive-file-name">{item.path}</Text>
            </View>
          </Button>
        ))}
      </View>
      <Text className="interactive-card-meta">{file.contentType || ext}</Text>
      <View className="interactive-card-actions">
        {file.content ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => setPreview(!preview)}>
              {t('agentCards.preview')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => Taro.setClipboardData({ data: file.content })}
            >
              {t('agentCards.copy')}
            </Button>
          </>
        ) : null}
        <Button size="sm" loading={busy} disabled={busy || (document && !file.url)} onClick={open}>
          {t(document ? 'agentCards.open' : 'agentCards.download')}
        </Button>
      </View>
      {preview ? (
        <View className="interactive-card-preview">
          {ext === 'md' ? (
            <Markdown content={file.content} />
          ) : (
            <Text selectable className="interactive-card-description">
              {file.content}
            </Text>
          )}
        </View>
      ) : null}
      {error || (document && !file.url) ? (
        <Text className="interactive-card-error">{t('agentCards.fileFailed')}</Text>
      ) : null}
    </View>
  )
}
