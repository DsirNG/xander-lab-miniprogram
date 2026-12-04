import { useMemo, useRef, useState } from 'react'
import {
  Image,
  MovableArea,
  MovableView,
  RichText,
  ScrollView,
  Text,
  View,
} from '@tarojs/components'
import Taro from '@tarojs/taro'
import { ThemeView } from '@/components/ThemeView'
import { NavBar } from '@/components/NavBar'
import { FileArtifactIcon } from '@/components/FileArtifactIcon'
import { Markdown } from '@/components/Markdown'
import { Button } from '@/components/ui/Button'
import { t, useLocale } from '@/i18n'
import {
  countLines,
  detectArtifactKind,
  formatByteSize,
  formatJsonContent,
  getActiveArtifactPreview,
  getFileBaseName,
  getFileExtension,
  hasSvgAnimation,
  isDocumentExtension,
  isRichPreviewKind,
  openOrShareArtifactFile,
  parseCsvTable,
  sanitizeHtmlForRichText,
  svgToDataUri,
} from '@/utils/artifactPreview'
import './index.scss'

type CanvasBg = 'checker' | 'light' | 'dark'

export default function ArtifactPreviewPage() {
  useLocale()
  const initial = useMemo(() => getActiveArtifactPreview(), [])
  const artifact = initial?.artifact ?? null
  const [selectedIndex, setSelectedIndex] = useState(initial?.initialIndex ?? 0)
  const [viewMode, setViewMode] = useState<'preview' | 'source'>('preview')
  const [canvasBg, setCanvasBg] = useState<CanvasBg>('checker')
  const [scaleValue, setScaleValue] = useState(1)
  const [scaleKey, setScaleKey] = useState(0)
  const [svgFailed, setSvgFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const lock = useRef(false)

  if (!artifact || !artifact.files.length) {
    return (
      <ThemeView className="artifact-page">
        <NavBar title={t('agentCards.files')} showBack />
        <View className="artifact-empty">
          <Text className="artifact-empty-text">{t('agentCards.empty')}</Text>
        </View>
      </ThemeView>
    )
  }

  const file = artifact.files[Math.min(selectedIndex, artifact.files.length - 1)]
  const fileName = getFileBaseName(file.path)
  const ext = getFileExtension(file.path)
  const kind = detectArtifactKind(file)
  const isDoc = isDocumentExtension(ext)
  const canRichPreview =
    isRichPreviewKind(kind) &&
    (kind === 'image' ? Boolean(file.url) : Boolean(file.content))
  const effectiveMode = canRichPreview ? viewMode : 'source'

  const svgUri = useMemo(
    () => (kind === 'svg' && file.content ? svgToDataUri(file.content) : ''),
    [kind, file.content],
  )
  const animatedSvg = useMemo(
    () => kind === 'svg' && hasSvgAnimation(file.content),
    [kind, file.content],
  )
  const csvData = useMemo(
    () =>
      kind === 'csv' && file.content
        ? parseCsvTable(file.content, ext === 'tsv' ? '\t' : ',')
        : { headers: [], rows: [], truncated: false },
    [kind, file.content, ext],
  )
  const safeHtml = useMemo(
    () => (kind === 'html' && file.content ? sanitizeHtmlForRichText(file.content) : ''),
    [kind, file.content],
  )
  const displaySource = useMemo(() => {
    if (!file.content) return ''
    return kind === 'json' ? formatJsonContent(file.content) : file.content
  }, [kind, file.content])
  const sourceLines = useMemo(
    () => (displaySource ? displaySource.replace(/\r\n/g, '\n').split('\n') : []),
    [displaySource],
  )

  const handleSelectFile = (index: number) => {
    setSelectedIndex(index)
    setViewMode('preview')
    setSvgFailed(false)
    setError(false)
    setScaleValue(1)
    setScaleKey(k => k + 1)
  }

  const handleCopy = async () => {
    const data = file.content || file.url || ''
    if (!data) return
    await Taro.setClipboardData({ data })
  }

  const handleOpenOrShare = async () => {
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

  const handlePreviewImage = () => {
    if (!file.url) return
    void Taro.previewImage({ urls: [file.url], current: file.url })
  }

  const metaParts: string[] = []
  if (ext) metaParts.push(ext.toUpperCase())
  if (file.content) {
    metaParts.push(formatByteSize(file.content))
    metaParts.push(t('agentCards.lineCount', { count: countLines(file.content) }))
  }

  return (
    <ThemeView className="artifact-page">
      <NavBar title={artifact.name || fileName} showBack />

      {artifact.files.length > 1 ? (
        <ScrollView scrollX className="artifact-file-strip" showScrollbar={false}>
          <View className="artifact-file-strip-inner">
            {artifact.files.map((item, index) => (
              <View
                key={item.path}
                className={`artifact-file-pill${index === selectedIndex ? ' is-active' : ''}`}
                onClick={() => handleSelectFile(index)}
              >
                <FileArtifactIcon filename={item.path} format={artifact.format} size={20} />
                <Text className="artifact-file-pill-text">{getFileBaseName(item.path)}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : null}

      <View className="artifact-toolbar">
        <View className="artifact-meta-group">
          <Text className="artifact-filename">{fileName}</Text>
          {metaParts.length ? (
            <Text className="artifact-meta-text">{metaParts.join(' · ')}</Text>
          ) : null}
        </View>
        {canRichPreview && file.content ? (
          <View className="artifact-segment">
            <View
              className={`artifact-segment-item${effectiveMode === 'preview' ? ' is-active' : ''}`}
              onClick={() => setViewMode('preview')}
            >
              <Text>{t('agentCards.preview')}</Text>
            </View>
            <View
              className={`artifact-segment-item${effectiveMode === 'source' ? ' is-active' : ''}`}
              onClick={() => setViewMode('source')}
            >
              <Text>{t('agentCards.sourceCode')}</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View className="artifact-stage">
        {isDoc ? (
          <View className="artifact-doc-stage">
            <FileArtifactIcon filename={file.path} format={artifact.format} size={76} />
            <Text className="artifact-doc-title">{fileName}</Text>
            <Text className="artifact-doc-badge">{ext.toUpperCase()}</Text>
            {artifact.summary ? (
              <Text className="artifact-doc-summary">{artifact.summary}</Text>
            ) : null}
            <Button
              loading={busy}
              disabled={busy || !file.url}
              onClick={handleOpenOrShare}
            >
              {t('agentCards.openDocument')}
            </Button>
            {!file.url ? (
              <Text className="artifact-doc-error">{t('agentCards.fileFailed')}</Text>
            ) : null}
          </View>
        ) : effectiveMode === 'preview' && kind === 'svg' && svgUri && !svgFailed ? (
          <View className="artifact-svg-wrap">
            {animatedSvg ? (
              <View className="artifact-notice-banner">
                <Text className="artifact-notice-text">{t('agentCards.svgAnimatedHint')}</Text>
              </View>
            ) : null}
            <MovableArea className={`artifact-canvas is-${canvasBg}`}>
              <MovableView
                key={scaleKey}
                className="artifact-canvas-movable"
                direction="all"
                scale
                scaleMin={0.5}
                scaleMax={4}
                scaleValue={scaleValue}
                outOfBounds
              >
                <Image
                  className="artifact-svg-image"
                  src={svgUri}
                  mode="aspectFit"
                  onError={() => setSvgFailed(true)}
                />
              </MovableView>
            </MovableArea>
            <View className="artifact-canvas-controls">
              <View className="artifact-bg-pills">
                {(['checker', 'light', 'dark'] as CanvasBg[]).map(bg => (
                  <View
                    key={bg}
                    className={`artifact-bg-pill${canvasBg === bg ? ' is-active' : ''}`}
                    onClick={() => setCanvasBg(bg)}
                  >
                    <Text>{t(`agentCards.canvasBg.${bg}`)}</Text>
                  </View>
                ))}
              </View>
              <View
                className="artifact-bg-pill"
                onClick={() => {
                  setScaleValue(1)
                  setScaleKey(k => k + 1)
                }}
              >
                <Text>{t('agentCards.resetZoom')}</Text>
              </View>
            </View>
          </View>
        ) : effectiveMode === 'preview' && kind === 'image' && file.url ? (
          <View className="artifact-image-stage" onClick={handlePreviewImage}>
            <Image className="artifact-image-full" src={file.url} mode="aspectFit" />
            <Text className="artifact-image-tip">{t('agentCards.tapToZoom')}</Text>
          </View>
        ) : effectiveMode === 'preview' && kind === 'markdown' ? (
          <ScrollView scrollY className="artifact-scroll-sheet">
            <View className="artifact-markdown-body">
              <Markdown content={file.content} />
            </View>
          </ScrollView>
        ) : effectiveMode === 'preview' && kind === 'csv' && csvData.headers.length > 0 ? (
          <ScrollView scrollY scrollX className="artifact-scroll-sheet">
            <View className="artifact-csv-table">
              <View className="artifact-csv-row is-header">
                {csvData.headers.map((header, i) => (
                  <Text key={i} className="artifact-csv-cell is-header">
                    {header}
                  </Text>
                ))}
              </View>
              {csvData.rows.map((row, rIdx) => (
                <View key={rIdx} className={`artifact-csv-row${rIdx % 2 === 1 ? ' is-alt' : ''}`}>
                  {csvData.headers.map((_, cIdx) => (
                    <Text key={cIdx} className="artifact-csv-cell">
                      {row[cIdx] ?? ''}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : effectiveMode === 'preview' && kind === 'html' ? (
          <ScrollView scrollY className="artifact-scroll-sheet">
            <View className="artifact-notice-banner">
              <Text className="artifact-notice-text">{t('agentCards.htmlStaticHint')}</Text>
            </View>
            <View className="artifact-html-body">
              {safeHtml ? (
                <RichText nodes={safeHtml} />
              ) : (
                <Text className="artifact-empty-text">{t('agentCards.empty')}</Text>
              )}
            </View>
          </ScrollView>
        ) : (
          <ScrollView scrollY className="artifact-scroll-sheet">
            <ScrollView scrollX className="artifact-code-card">
              <View className="artifact-code-lines">
                {sourceLines.map((line, index) => (
                  <View key={index} className="artifact-code-line">
                    <Text className="artifact-code-gutter">{index + 1}</Text>
                    <Text selectable className="artifact-code-text">
                      {line || ' '}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </ScrollView>
        )}
      </View>

      {error ? (
        <View className="artifact-error-bar">
          <Text className="artifact-doc-error">{t('agentCards.fileFailed')}</Text>
        </View>
      ) : null}

      <View className="artifact-bottom-bar">
        {file.content ? (
          <Button size="sm" variant="secondary" onClick={handleCopy}>
            {t('agentCards.copy')}
          </Button>
        ) : null}
        <Button
          size="sm"
          loading={busy}
          disabled={busy || (isDoc && !file.url)}
          onClick={handleOpenOrShare}
        >
          {t(isDoc ? 'agentCards.openDocument' : 'agentCards.shareFile')}
        </Button>
      </View>
    </ThemeView>
  )
}
