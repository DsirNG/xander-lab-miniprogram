import { Image, Input, ScrollView, Swiper, SwiperItem, Text, Textarea, View } from '@tarojs/components'
import Taro, { useDidHide, useRouter } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { ThemeView } from '@/components/ThemeView'
import { NavBar } from '@/components/NavBar'
import { Icon } from '@/components/Icon'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/Skeleton'
import { PresentationImage } from '@/components/PresentationImage'
import { usePresentation } from '@/hooks/usePresentation'
import {
  activePresentation,
  openPresentation,
  presentationId,
  safeMedia,
  type Presentation,
  type Slide,
  type SlideElement,
} from '@/api/presentation'
import { agentApi } from '@/api/agent'
import { getSessionVersion } from '@/utils/privateCache'
import { t, useLocale } from '@/i18n'
import { constrain, fonts, historyStep, patchElement, type History } from './model'
import './index.scss'

type EditorTab = 'style' | 'layers' | 'layout' | 'page'

const TEXT_SWATCHES = [
  '#F5F8FC',
  '#18181B',
  '#60DDCC',
  '#38BDF8',
  '#F59E0B',
  '#F87171',
  '#A78BFA',
  '#4ADE80',
]

const BG_SWATCHES = [
  '#0B192B',
  '#111827',
  '#18181B',
  '#1E293B',
  '#FFFFFF',
  '#F4F4F5',
  '#FEF3C7',
  '#ECFEFF',
]

const DEMO_PRESENTATION: Presentation = {
  id: '00000000000000000000000000000001',
  version: 2,
  currentVersion: 2,
  status: 'completed',
  deck: {
    title: 'DinQorAI 2026 产品路线图',
    palette: { background: '#0B192B', foreground: '#F5F8FC', accent: '#60DDCC' },
    slides: [
      {
        title: '移动端智能演示体验升级',
        layout: 'canvas',
        background: '#0B192B',
        notes: '开场介绍移动端 PPT 预览与画布编辑的核心改进：固定舞台、手势翻页与底部抽屉式属性面板。',
        sources: [
          { title: 'DinQorAI 移动端设计规范', url: 'https://dinqor.ai/design-system' },
          { title: 'Taro 小程序手势与性能指南', url: 'https://docs.taro.zone' },
        ],
        elements: [
          {
            type: 'shape',
            shape: 'rect',
            x: 72,
            y: 78,
            width: 196,
            height: 44,
            fill: '#132A45',
            stroke: '#60DDCC',
            strokeWidth: 2,
            radius: 22,
          },
          {
            type: 'text',
            x: 92,
            y: 86,
            width: 160,
            height: 32,
            text: 'Q4 PRODUCT',
            fontSize: 20,
            fontFamily: fonts[2],
            color: '#60DDCC',
            bold: true,
          },
          {
            type: 'text',
            x: 72,
            y: 164,
            width: 900,
            height: 150,
            text: '移动端智能演示体验升级',
            fontSize: 64,
            fontFamily: fonts[0],
            color: '#F5F8FC',
            bold: true,
          },
          {
            type: 'text',
            x: 72,
            y: 316,
            width: 860,
            height: 120,
            text: '原生手势翻页 · 固定画布实时编辑 · 分组抽屉属性面板',
            fontSize: 32,
            fontFamily: fonts[0],
            color: '#94A3B8',
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 72,
            y: 486,
            width: 340,
            height: 132,
            fill: '#132A45',
            radius: 18,
          },
          {
            type: 'text',
            x: 100,
            y: 512,
            width: 280,
            height: 90,
            text: '16:9 实时舞台\n所见即所得',
            fontSize: 28,
            fontFamily: fonts[0],
            color: '#F5F8FC',
            bold: true,
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 444,
            y: 486,
            width: 340,
            height: 132,
            fill: '#132A45',
            radius: 18,
          },
          {
            type: 'text',
            x: 472,
            y: 512,
            width: 280,
            height: 90,
            text: '触控优先交互\n色板与图层管理',
            fontSize: 28,
            fontFamily: fonts[0],
            color: '#60DDCC',
            bold: true,
          },
        ],
      },
      {
        title: '核心架构与交互范式',
        layout: 'canvas',
        background: '#111827',
        notes: '本页展示编辑态的三段式固定架构：顶部动作栏、中部固定画布、底部可切换属性页。',
        elements: [
          {
            type: 'text',
            x: 72,
            y: 72,
            width: 820,
            height: 90,
            text: '三段式移动端编辑架构',
            fontSize: 52,
            fontFamily: fonts[0],
            color: '#F5F8FC',
            bold: true,
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 72,
            y: 204,
            width: 356,
            height: 416,
            fill: '#1F2937',
            radius: 20,
          },
          {
            type: 'text',
            x: 104,
            y: 244,
            width: 292,
            height: 320,
            text: '01 顶部操作栏\n\n撤销、重做、放弃与保存常驻顶部，单手可及。',
            fontSize: 30,
            fontFamily: fonts[0],
            color: '#F5F8FC',
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 462,
            y: 204,
            width: 356,
            height: 416,
            fill: '#1F2937',
            radius: 20,
          },
          {
            type: 'text',
            x: 494,
            y: 244,
            width: 292,
            height: 320,
            text: '02 固定画布区\n\n移出 ScrollView，拖拽缩放与滚动彻底解耦。',
            fontSize: 30,
            fontFamily: fonts[0],
            color: '#60DDCC',
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 852,
            y: 204,
            width: 356,
            height: 416,
            fill: '#1F2937',
            radius: 20,
          },
          {
            type: 'text',
            x: 884,
            y: 244,
            width: 292,
            height: 320,
            text: '03 分组属性页\n\n样式、图层、位置、页面分 Tab 承载。',
            fontSize: 30,
            fontFamily: fonts[0],
            color: '#38BDF8',
          },
        ],
      },
      {
        title: '下一步发布计划',
        layout: 'canvas',
        background: '#FFFFFF',
        notes: '浅色背景幻灯片示例，用于验证画布边界、选中框对比度与深浅色主题表现。',
        elements: [
          {
            type: 'text',
            x: 72,
            y: 88,
            width: 900,
            height: 96,
            text: '浅色幻灯片排版示例',
            fontSize: 56,
            fontFamily: fonts[0],
            color: '#18181B',
            bold: true,
          },
          {
            type: 'shape',
            shape: 'rect',
            x: 72,
            y: 220,
            width: 1136,
            height: 6,
            fill: '#18181B',
            radius: 3,
          },
          {
            type: 'text',
            x: 72,
            y: 276,
            width: 1100,
            height: 260,
            text: '• 支持微信小程序与 H5 双端一致体验\n• 完整遵循黑白灰克制设计 Token\n• 所有文案同步中英文与多语言校验',
            fontSize: 36,
            fontFamily: fonts[0],
            color: '#3F3F46',
          },
        ],
      },
    ],
  },
}

function getViewportWidth(): number {
  try {
    const info = Taro.getWindowInfo?.()
    if (info?.windowWidth) return Math.min(info.windowWidth, 480)
  } catch {
    // Fallback for environments where getWindowInfo is unavailable
  }
  if (typeof window !== 'undefined' && window.innerWidth) return Math.min(window.innerWidth, 480)
  return 390
}

function getStatusTone(status: string): 'success' | 'danger' | 'active' | 'muted' {
  if (status === 'completed') return 'success'
  if (status === 'failed') return 'danger'
  if (activePresentation(status)) return 'active'
  return 'muted'
}

export default function PresentationPage() {
  useLocale()
  const router = useRouter()
  const isH5Demo = process.env.TARO_ENV === 'h5' && router.params.demo === '1'
  const id = presentationId(router.params.id) || ''
  const remote = usePresentation(isH5Demo ? '' : id)
  const [demoData, setDemoData] = useState<Presentation>(DEMO_PRESENTATION)
  const data = isH5Demo ? demoData : remote.data
  const error = isH5Demo ? false : remote.error
  const busy = isH5Demo ? false : remote.busy
  const reload = isH5Demo ? () => setDemoData(v => ({ ...v })) : remote.reload

  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<{
    slide: Slide
    data: Presentation
    preview: string
    page: number
  } | null>(null)
  const [fileBusy, setFileBusy] = useState(false)
  const [fileError, setFileError] = useState(false)
  const fileLock = useRef(false)

  const slides = data?.deck.slides || []
  const safePage = Math.min(page, Math.max(0, slides.length - 1))
  const slide = slides[safePage]
  const active = !!data && activePresentation(data.status)
  const preview = data?.status === 'completed' ? safeMedia(data.files?.previews?.[safePage]?.url) : ''
  const previewUrls = (data?.files?.previews || []).map(p => safeMedia(p.url)).filter(Boolean)

  const file = async (share: boolean) => {
    if (isH5Demo) {
      void Taro.showToast({
        title: share ? t('ppt.share') : t('ppt.download'),
        icon: 'none',
      })
      return
    }
    if (fileLock.current) return
    fileLock.current = true
    setFileBusy(true)
    setFileError(false)
    try {
      await openPresentation(id, share)
    } catch {
      setFileError(true)
    } finally {
      fileLock.current = false
      setFileBusy(false)
    }
  }

  const handleSave = async (next: Slide) => {
    if (!editing) return
    if (isH5Demo) {
      setDemoData(prev => ({
        ...prev,
        version: prev.version + 1,
        currentVersion: prev.currentVersion + 1,
        deck: {
          ...prev.deck,
          slides: prev.deck.slides.map((item, idx) => (idx === editing.page ? next : item)),
        },
      }))
      setEditing(null)
      return
    }
    if (
      await remote.mutate('revise', {
        expectedVersion: editing.data.currentVersion,
        slideIndex: editing.page,
        slide: next,
      })
    ) {
      setEditing(null)
    }
  }

  const handleCopySource = (url: string) => {
    void Taro.setClipboardData({
      data: url,
      success: () => {
        void Taro.showToast({ title: t('ppt.copied'), icon: 'none' })
      },
    })
  }

  return (
    <ThemeView className="ppt-page">
      <NavBar
        title={data?.deck.title || t('ppt.title')}
        showBack
        onBack={editing ? () => setEditing(null) : undefined}
      />

      {!isH5Demo && !id ? (
        <View className="ppt-empty-state">
          <Text className="ppt-error">{t('ppt.invalid')}</Text>
        </View>
      ) : !data && !error ? (
        <View className="ppt-body">
          <Skeleton layout="articleDetail" />
        </View>
      ) : null}

      {error || fileError ? (
        <View className="ppt-banner ppt-banner--error">
          <Text className="ppt-banner-text">{t('ppt.syncFailed')}</Text>
          <Button size="sm" variant="secondary" onClick={reload}>
            {t('ppt.refresh')}
          </Button>
        </View>
      ) : null}

      {data && slide ? (
        editing ? (
          <SlideEditor
            key={`${data.id}-${editing.page}`}
            slide={editing.slide}
            data={editing.data}
            preview={editing.preview}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSave={handleSave}
          />
        ) : (
          <View className="ppt-preview-shell">
            <ScrollView scrollY className="ppt-scroll">
              <View className="ppt-body">
                <View className="ppt-status-bar">
                  <View className="ppt-status-meta">
                    <View className={`ppt-status-dot ppt-status-dot--${getStatusTone(data.status)}`} />
                    <Text className="ppt-status-label">{t(`ppt.status.${data.status}`)}</Text>
                    <Text className="ppt-status-sep">·</Text>
                    <Text className="ppt-status-detail">
                      {t('ppt.saved', { count: slides.length, version: data.version })}
                    </Text>
                  </View>
                  <View
                    className={`ppt-icon-btn${busy ? ' ppt-icon-btn--disabled' : ''}`}
                    hoverClass="ppt-icon-btn--pressed"
                    onClick={() => {
                      if (!busy) reload()
                    }}
                  >
                    <Icon name="refresh" className="ppt-icon-sm" />
                  </View>
                </View>

                {data.error ? (
                  <View className="ppt-banner ppt-banner--error">
                    <Text className="ppt-banner-text">{data.error}</Text>
                  </View>
                ) : null}

                <View className="ppt-stage-card">
                  {slides.length > 1 ? (
                    <Swiper
                      className="ppt-swiper"
                      current={safePage}
                      duration={240}
                      onChange={event => setPage(event.detail.current)}
                    >
                      {slides.map((item, idx) => {
                        const url =
                          data.status === 'completed' ? safeMedia(data.files?.previews?.[idx]?.url) : ''
                        return (
                          <SwiperItem key={idx} className="ppt-swiper-item">
                            <SlideStageView
                              slide={item}
                              data={data}
                              previewUrl={url}
                              active={active}
                              showCanvasFallback={isH5Demo}
                              onPreview={() => {
                                if (url) {
                                  void Taro.previewImage({
                                    current: url,
                                    urls: previewUrls.length ? previewUrls : [url],
                                  })
                                }
                              }}
                            />
                          </SwiperItem>
                        )
                      })}
                    </Swiper>
                  ) : (
                    <SlideStageView
                      slide={slide}
                      data={data}
                      previewUrl={preview}
                      active={active}
                      showCanvasFallback={isH5Demo}
                      onPreview={() => {
                        if (preview) {
                          void Taro.previewImage({
                            current: preview,
                            urls: previewUrls.length ? previewUrls : [preview],
                          })
                        }
                      }}
                    />
                  )}
                  <View className="ppt-page-pill">
                    <Text className="ppt-page-pill-text">
                      {safePage + 1} / {slides.length}
                    </Text>
                  </View>
                </View>

                <View className="ppt-slide-header">
                  <Text className="ppt-slide-title">{slide.title}</Text>
                  {slides.length > 1 ? (
                    <View className="ppt-pager-controls">
                      <View
                        className={`ppt-pager-btn${safePage === 0 ? ' ppt-pager-btn--disabled' : ''}`}
                        hoverClass="ppt-pager-btn--pressed"
                        onClick={() => {
                          if (safePage > 0) setPage(v => v - 1)
                        }}
                      >
                        <Text className="ppt-pager-btn-text">{t('ppt.previous')}</Text>
                      </View>
                      <View
                        className={`ppt-pager-btn${
                          safePage >= slides.length - 1 ? ' ppt-pager-btn--disabled' : ''
                        }`}
                        hoverClass="ppt-pager-btn--pressed"
                        onClick={() => {
                          if (safePage < slides.length - 1) setPage(v => v + 1)
                        }}
                      >
                        <Text className="ppt-pager-btn-text">{t('ppt.next')}</Text>
                      </View>
                    </View>
                  ) : null}
                </View>

                <ScrollView scrollX className="ppt-thumbnails" showScrollbar={false}>
                  <View className="ppt-thumbnail-row">
                    {slides.map((item, i) => {
                      const thumbUrl =
                        data.status === 'completed' ? safeMedia(data.files?.previews?.[i]?.url) : ''
                      const isSelected = i === safePage
                      return (
                        <View
                          key={i}
                          className={`ppt-thumbnail${isSelected ? ' ppt-thumbnail--selected' : ''}`}
                          onClick={() => setPage(i)}
                        >
                          <View className="ppt-thumbnail-frame">
                            {thumbUrl ? (
                              <Image src={thumbUrl} mode="aspectFill" className="ppt-thumbnail-img" />
                            ) : isH5Demo && item.layout === 'canvas' ? (
                              <StaticCanvasPreview slide={item} data={data} width={116} />
                            ) : (
                              <View
                                className="ppt-thumbnail-fallback"
                                style={{
                                  background:
                                    item.background || data.deck.palette?.background || '#18181b',
                                }}
                              >
                                <Text className="ppt-thumbnail-num">{i + 1}</Text>
                              </View>
                            )}
                            <View className="ppt-thumbnail-badge">
                              <Text className="ppt-thumbnail-badge-text">{i + 1}</Text>
                            </View>
                          </View>
                          <Text className="ppt-thumbnail-title">{item.title}</Text>
                        </View>
                      )
                    })}
                  </View>
                </ScrollView>

                {slide.notes ? (
                  <View className="ppt-card">
                    <Text className="ppt-card-title">{t('ppt.notes')}</Text>
                    <Text className="ppt-card-body">{slide.notes}</Text>
                  </View>
                ) : null}

                {slide.sources?.length ? (
                  <View className="ppt-card">
                    <Text className="ppt-card-title">{t('ppt.sources')}</Text>
                    <View className="ppt-source-list">
                      {slide.sources.map((source, i) => (
                        <View
                          key={i}
                          className="ppt-source-item"
                          hoverClass="ppt-source-item--pressed"
                          onClick={() => handleCopySource(source.url)}
                        >
                          <Text className="ppt-source-text">{source.title}</Text>
                          <Icon name="copy" className="ppt-icon-xs" />
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            </ScrollView>

            <View className="ppt-bottom-bar">
              {active ? (
                <Button
                  block
                  variant="danger"
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    remote.mutate('cancel', { expectedVersion: data.currentVersion })
                  }
                >
                  {t('ppt.cancel')}
                </Button>
              ) : (
                <View className="ppt-bottom-actions">
                  {data.status === 'completed' ? (
                    <>
                      <View
                        className={`ppt-action-chip${fileBusy ? ' ppt-action-chip--disabled' : ''}`}
                        hoverClass="ppt-action-chip--pressed"
                        onClick={() => {
                          if (!fileBusy) void file(false)
                        }}
                      >
                        <Icon name="files" className="ppt-icon-sm" />
                        <Text className="ppt-action-chip-text">{t('ppt.download')}</Text>
                      </View>
                      <View
                        className={`ppt-action-chip${fileBusy ? ' ppt-action-chip--disabled' : ''}`}
                        hoverClass="ppt-action-chip--pressed"
                        onClick={() => {
                          if (!fileBusy) void file(true)
                        }}
                      >
                        <Icon name="share" className="ppt-icon-sm" />
                        <Text className="ppt-action-chip-text">{t('ppt.share')}</Text>
                      </View>
                    </>
                  ) : null}
                  {['failed', 'cancelled'].includes(data.status) ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      loading={busy}
                      onClick={() =>
                        remote.mutate('retry', { expectedVersion: data.currentVersion })
                      }
                    >
                      {t('ppt.retry')}
                    </Button>
                  ) : null}
                  <Button
                    className="ppt-bottom-primary"
                    disabled={busy}
                    onClick={() => setEditing({ slide, data, preview, page: safePage })}
                  >
                    {t('ppt.edit')}
                  </Button>
                </View>
              )}
            </View>
          </View>
        )
      ) : null}
    </ThemeView>
  )
}

function SlideStageView({
  slide,
  data,
  previewUrl,
  active,
  showCanvasFallback,
  onPreview,
}: {
  slide: Slide
  data: Presentation
  previewUrl: string
  active: boolean
  showCanvasFallback: boolean
  onPreview: () => void
}) {
  if (previewUrl) {
    return <PresentationImage src={previewUrl} onClick={onPreview} />
  }
  if (showCanvasFallback && slide.layout === 'canvas') {
    const stageWidth = getViewportWidth() - 32
    return <StaticCanvasPreview slide={slide} data={data} width={stageWidth} />
  }
  return (
    <View className="ppt-pending">
      <Text className="ppt-pending-text">{t(active ? 'ppt.processing' : 'ppt.notReady')}</Text>
    </View>
  )
}

function StaticCanvasPreview({
  slide,
  data,
  width,
}: {
  slide: Slide
  data: Presentation
  width: number
}) {
  const scale = Math.max(0.05, Math.min(1, width / 1280))
  const elements = slide.elements || []
  const assets = data.assets || []
  return (
    <View className="ppt-scene-host" style={{ width: `${width}px`, height: `${720 * scale}px` }}>
      <View
        className="ppt-scene"
        style={{
          width: '1280px',
          height: '720px',
          transform: `scale(${scale})`,
          background: slide.background || data.deck.palette?.background || '#0B192B',
        }}
      >
        {elements.map((el, index) => (
          <View
            key={index}
            className="ppt-element"
            style={{
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.width}px`,
              height: `${el.height}px`,
              opacity: el.opacity ?? 1,
            }}
          >
            <ElementContent el={el} data={data} localAssets={assets} />
          </View>
        ))}
      </View>
    </View>
  )
}

function ElementContent({
  el,
  data,
  localAssets,
  preview,
  svgCropStyle,
}: {
  el: SlideElement
  data: Presentation
  localAssets: { key: string; url: string }[]
  preview?: string
  svgCropStyle?: Record<string, string>
}) {
  if (el.type === 'text') {
    return (
      <Text
        style={{
          fontSize: `${el.fontSize || 28}px`,
          color: el.color || data.deck.palette?.foreground || '#F5F8FC',
          fontWeight: el.bold ? '700' : '400',
          fontFamily: el.fontFamily?.includes('Serif')
            ? 'serif'
            : el.fontFamily?.includes('Mono')
              ? 'monospace'
              : 'sans-serif',
          textAlign: el.align || 'left',
          whiteSpace: 'pre-wrap',
          lineHeight: 1.25,
          display: 'block',
        }}
      >
        {el.text}
      </Text>
    )
  }
  if (el.type === 'shape') {
    return (
      <View
        style={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          background:
            el.shape === 'line' ? el.stroke || 'transparent' : el.fill || 'transparent',
          border:
            el.shape === 'line'
              ? undefined
              : `${el.strokeWidth || 0}px solid ${el.stroke || 'transparent'}`,
          borderRadius: el.shape === 'ellipse' ? '50%' : `${el.radius || 0}px`,
        }}
      />
    )
  }
  if (el.type === 'image') {
    return (
      <Image
        src={safeMedia(
          localAssets.find(
            asset =>
              asset.key ===
              `${el.assetId ? 'media' : 'attachment'}:${el.assetId || el.attachmentId}`,
          )?.url,
        )}
        mode={el.fit === 'contain' ? 'aspectFit' : 'aspectFill'}
        style={{ width: '100%', height: '100%' }}
      />
    )
  }
  if (preview && svgCropStyle) {
    return (
      <View className="ppt-svg-crop">
        <Image src={preview} style={svgCropStyle} />
      </View>
    )
  }
  return <Text>{t('ppt.vector')}</Text>
}

function ColorPickerField({
  label,
  value,
  swatches,
  disabled,
  onChange,
}: {
  label: string
  value: string
  swatches: string[]
  disabled: boolean
  onChange: (next: string) => void
}) {
  const normalized = value.trim().toUpperCase()
  return (
    <View className="ppt-section">
      <View className="ppt-section-head">
        <Text className="ppt-section-label">{label}</Text>
        <View className="ppt-hex-input-wrap">
          <View className="ppt-hex-dot" style={{ background: value || '#18181B' }} />
          <Input
            className="ppt-hex-input"
            disabled={disabled}
            value={value}
            onInput={event => onChange(event.detail.value)}
          />
        </View>
      </View>
      <View className="ppt-swatches">
        {swatches.map(swatch => {
          const active = normalized === swatch.toUpperCase()
          return (
            <View
              key={swatch}
              className={`ppt-swatch${active ? ' ppt-swatch--active' : ''}`}
              style={{ background: swatch }}
              onClick={() => {
                if (!disabled) onChange(swatch)
              }}
            />
          )
        })}
      </View>
    </View>
  )
}

function SlideEditor({
  slide,
  data,
  preview,
  busy,
  onCancel,
  onSave,
}: {
  slide: Slide
  data: Presentation
  preview: string
  busy: boolean
  onCancel: () => void
  onSave: (slide: Slide) => Promise<void>
}) {
  const isCanvas = slide.layout === 'canvas'
  const [history, setHistory] = useState<History>({ past: [], present: slide, future: [] })
  const [selected, setSelected] = useState(0)
  const [tab, setTab] = useState<EditorTab>(isCanvas ? 'style' : 'page')
  const [draft, setDraft] = useState<Slide | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(false)
  const [localAssets, setLocalAssets] = useState(data.assets || [])
  const life = useRef(true)
  const uploadLock = useRef(false)
  const drag = useRef<{
    x: number
    y: number
    el: SlideElement
    slide: Slide
    index: number
    resize: boolean
    latest: Slide
  } | null>(null)

  useEffect(
    () => () => {
      life.current = false
    },
    [],
  )
  useDidHide(() => {
    drag.current = null
  })

  const page = draft || history.present
  const elements = page.elements || []
  const element = selected >= 0 ? elements[selected] : undefined
  const blocked = busy || uploading
  const stageWidth = getViewportWidth() - 24
  const scale = Math.max(0.1, Math.min(1, stageWidth / 1280))

  const commit = (next: Slide) => {
    setHistory(state => historyStep(state, { type: 'change', slide: next }))
    setDraft(null)
  }

  const patch = (change: Partial<SlideElement>) => {
    if (element && selected >= 0) commit(patchElement(page, selected, change))
  }

  const reorder = (front: boolean) => {
    if (!element || selected < 0) return
    const rest = elements.filter((_, i) => i !== selected)
    commit({ ...page, elements: front ? [...rest, element] : [element, ...rest] })
    setSelected(front ? rest.length : 0)
  }

  const duplicateSelected = () => {
    if (!element || blocked) return
    commit({
      ...page,
      elements: [...elements, constrain(element, { x: element.x + 16, y: element.y + 16 })],
    })
    setSelected(elements.length)
  }

  const removeSelected = () => {
    if (!element || blocked || selected < 0) return
    const nextElements = elements.filter((_, i) => i !== selected)
    commit({ ...page, elements: nextElements })
    setSelected(nextElements.length ? Math.min(selected, nextElements.length - 1) : -1)
  }

  const add = (type: 'text' | 'shape') => {
    const el: SlideElement =
      type === 'text'
        ? {
            type,
            x: 80,
            y: 80,
            width: 480,
            height: 120,
            text: t('ppt.newText'),
            fontSize: 36,
            fontFamily: fonts[0],
            color: data.deck.palette?.foreground || '#F5F8FC',
          }
        : {
            type,
            shape: 'rect',
            x: 100,
            y: 100,
            width: 280,
            height: 160,
            fill: data.deck.palette?.accent || '#60DDCC',
          }
    commit({ ...page, elements: [...elements, el] })
    setSelected(elements.length)
    setTab('style')
  }

  const upload = async () => {
    if (uploadLock.current || blocked) return
    uploadLock.current = true
    setUploading(true)
    setError(false)
    const session = getSessionVersion()
    try {
      const chosen = await Taro.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      })
      if (!life.current || session !== getSessionVersion()) return
      const attachment = await agentApi.uploadAttachment(chosen.tempFilePaths[0])
      if (!life.current || session !== getSessionVersion()) return
      const attachmentId = Number((attachment as any).id)
      if (!Number.isInteger(attachmentId) || !safeMedia(attachment.url)) throw new Error('asset')
      setLocalAssets(previous => [
        ...previous,
        { key: `attachment:${attachmentId}`, url: attachment.url },
      ])
      const el: SlideElement = {
        type: 'image',
        x: element?.x ?? 100,
        y: element?.y ?? 100,
        width: element?.width ?? 480,
        height: element?.height ?? 320,
        attachmentId,
        alt: attachment.name,
        fit: 'contain',
      }
      if (element?.type === 'image') {
        commit({ ...page, elements: elements.map((item, i) => (i === selected ? el : item)) })
      } else {
        commit({ ...page, elements: [...elements, el] })
        setSelected(elements.length)
      }
    } catch (reason) {
      if (life.current && !/cancel/i.test(String((reason as any)?.errMsg || reason))) setError(true)
    } finally {
      uploadLock.current = false
      if (life.current) setUploading(false)
    }
  }

  const touch = (event: any, index: number, resize = false) => {
    if (blocked) return
    event.stopPropagation()
    const point = event.touches?.[0]
    if (!point) return
    setSelected(index)
    drag.current = {
      x: point.clientX,
      y: point.clientY,
      el: elements[index],
      slide: page,
      index,
      resize,
      latest: page,
    }
  }

  const move = (event: any) => {
    const start = drag.current
    if (!start) return
    event.stopPropagation()
    const point = event.touches?.[0]
    if (!point) return
    const dx = (point.clientX - start.x) / scale
    const dy = (point.clientY - start.y) / scale
    const change = start.resize
      ? { width: start.el.width + dx, height: start.el.height + dy }
      : { x: start.el.x + dx, y: start.el.y + dy }
    start.latest = patchElement(start.slide, start.index, change)
    setDraft(start.latest)
  }

  const end = () => {
    if (drag.current) {
      commit(drag.current.latest)
      drag.current = null
    }
  }

  const svgCrop = (el: SlideElement) => {
    const original = slide.elements?.find(item => item.type === 'svg' && item.svg === el.svg) || el
    const sx = el.width / original.width
    const sy = el.height / original.height
    return {
      position: 'absolute' as const,
      width: `${1280 * sx}px`,
      height: `${720 * sy}px`,
      left: `-${original.x * sx}px`,
      top: `-${original.y * sy}px`,
    }
  }

  const tabs: { key: EditorTab; label: string }[] =
    page.layout === 'canvas'
      ? [
          { key: 'style', label: t('ppt.tabStyle') },
          { key: 'layers', label: `${t('ppt.tabLayers')} (${elements.length})` },
          { key: 'layout', label: t('ppt.tabLayout') },
          { key: 'page', label: t('ppt.tabPage') },
        ]
      : [{ key: 'page', label: t('ppt.tabPage') }]

  return (
    <View className="ppt-editor-shell">
      <View className="ppt-editor-topbar">
        <View
          className={`ppt-top-btn${blocked ? ' ppt-top-btn--disabled' : ''}`}
          hoverClass="ppt-top-btn--pressed"
          onClick={() => {
            if (!blocked) onCancel()
          }}
        >
          <Text className="ppt-top-btn-text">{t('ppt.discard')}</Text>
        </View>

        <View className="ppt-history-pill">
          <View
            className={`ppt-history-btn${blocked || !history.past.length ? ' ppt-history-btn--disabled' : ''}`}
            hoverClass="ppt-history-btn--pressed"
            onClick={() => {
              if (blocked || !history.past.length) return
              setDraft(null)
              setHistory(s => historyStep(s, { type: 'undo' }))
            }}
          >
            <Text className="ppt-history-btn-text">{t('ppt.undo')}</Text>
          </View>
          <View className="ppt-history-sep" />
          <View
            className={`ppt-history-btn${blocked || !history.future.length ? ' ppt-history-btn--disabled' : ''}`}
            hoverClass="ppt-history-btn--pressed"
            onClick={() => {
              if (blocked || !history.future.length) return
              setDraft(null)
              setHistory(s => historyStep(s, { type: 'redo' }))
            }}
          >
            <Text className="ppt-history-btn-text">{t('ppt.redo')}</Text>
          </View>
        </View>

        <View
          className={`ppt-save-pill${blocked ? ' ppt-save-pill--disabled' : ''}`}
          hoverClass="ppt-save-pill--pressed"
          onClick={() => {
            if (!blocked) void onSave(page)
          }}
        >
          <Text className="ppt-save-pill-text">{busy ? t('ppt.loading') : t('ppt.save')}</Text>
        </View>
      </View>

      {page.layout === 'canvas' ? (
        <View className="ppt-stage-dock" catchMove>
          <View
            className="ppt-scene-host"
            style={{ width: `${stageWidth}px`, height: `${720 * scale}px` }}
          >
            <View
              className="ppt-scene"
              style={{
                width: '1280px',
                height: '720px',
                transform: `scale(${scale})`,
                background: page.background || data.deck.palette?.background || '#0B192B',
              }}
              onClick={() => setSelected(-1)}
            >
              {elements.map((el, index) => (
                <View
                  key={index}
                  className={`ppt-element${selected === index ? ' ppt-element--selected' : ''}`}
                  style={{
                    left: `${el.x}px`,
                    top: `${el.y}px`,
                    width: `${el.width}px`,
                    height: `${el.height}px`,
                    opacity: el.opacity ?? 1,
                  }}
                  onTouchStart={event => touch(event, index)}
                  onTouchMove={move}
                  onTouchEnd={end}
                  onTouchCancel={end}
                  onClick={event => {
                    event.stopPropagation()
                    setSelected(index)
                  }}
                >
                  <View className="ppt-element-clip">
                    <ElementContent
                      el={el}
                      data={data}
                      localAssets={localAssets}
                      preview={preview}
                      svgCropStyle={el.type === 'svg' ? svgCrop(el) : undefined}
                    />
                  </View>
                  {selected === index ? (
                    <View
                      className="ppt-resize"
                      onTouchStart={event => touch(event, index, true)}
                      onTouchMove={move}
                      onTouchEnd={end}
                    >
                      <View className="ppt-resize-dot" />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : (
        <View className="ppt-legacy-dock">
          {preview ? (
            <View className="ppt-legacy-preview">
              <PresentationImage src={preview} />
            </View>
          ) : null}
          <Text className="ppt-hint">{t('ppt.legacy')}</Text>
        </View>
      )}

      {page.layout === 'canvas' && element ? (
        <View className="ppt-selection-bar">
          <View className="ppt-selection-info">
            <View className="ppt-selection-badge">
              <Text className="ppt-selection-badge-text">{selected + 1}</Text>
            </View>
            <Text className="ppt-selection-type">{t(`ppt.types.${element.type}`)}</Text>
            {element.text ? (
              <Text className="ppt-selection-snippet">
                · {element.text.replace(/\s+/g, ' ').slice(0, 18)}
              </Text>
            ) : null}
          </View>
          <View className="ppt-selection-actions">
            <View
              className={`ppt-mini-btn${blocked ? ' ppt-mini-btn--disabled' : ''}`}
              hoverClass="ppt-mini-btn--pressed"
              onClick={duplicateSelected}
            >
              <Icon name="copy" className="ppt-icon-xs" />
            </View>
            <View
              className={`ppt-mini-btn ppt-mini-btn--danger${blocked ? ' ppt-mini-btn--disabled' : ''}`}
              hoverClass="ppt-mini-btn--pressed"
              onClick={removeSelected}
            >
              <Icon name="trash" className="ppt-icon-xs" />
            </View>
          </View>
        </View>
      ) : null}

      <View className="ppt-sheet">
        {tabs.length > 1 ? (
          <View className="ppt-tabs">
            {tabs.map(item => (
              <View
                key={item.key}
                className={`ppt-tab${tab === item.key ? ' ppt-tab--active' : ''}`}
                onClick={() => setTab(item.key)}
              >
                <Text className="ppt-tab-text">{item.label}</Text>
                {tab === item.key ? <View className="ppt-tab-indicator" /> : null}
              </View>
            ))}
          </View>
        ) : null}

        <ScrollView scrollY className="ppt-sheet-scroll">
          <View className="ppt-sheet-body">
            {error ? <Text className="ppt-error">{t('ppt.uploadFailed')}</Text> : null}

            {tab === 'style' && page.layout === 'canvas' ? (
              element ? (
                <View className="ppt-panel">
                  {element.type === 'text' ? (
                    <>
                      <View className="ppt-section">
                        <Text className="ppt-section-label">{t('ppt.text')}</Text>
                        <Textarea
                          className="ppt-textarea"
                          disabled={blocked}
                          value={element.text || ''}
                          maxlength={-1}
                          onInput={event => patch({ text: event.detail.value })}
                        />
                      </View>

                      <View className="ppt-section">
                        <Text className="ppt-section-label">{t('ppt.fontSize')}</Text>
                        <View className="ppt-stepper-row">
                          <View
                            className="ppt-stepper-btn"
                            onClick={() =>
                              !blocked &&
                              patch({ fontSize: Math.max(8, (element.fontSize || 28) - 4) })
                            }
                          >
                            <Text className="ppt-stepper-sign">−</Text>
                          </View>
                          <Input
                            className="ppt-stepper-input"
                            disabled={blocked}
                            type="digit"
                            value={String(element.fontSize || 28)}
                            onInput={event =>
                              patch({
                                fontSize: Math.max(
                                  8,
                                  Math.min(200, Number(event.detail.value) || 8),
                                ),
                              })
                            }
                          />
                          <View
                            className="ppt-stepper-btn"
                            onClick={() =>
                              !blocked &&
                              patch({ fontSize: Math.min(200, (element.fontSize || 28) + 4) })
                            }
                          >
                            <Text className="ppt-stepper-sign">+</Text>
                          </View>

                          <View
                            className={`ppt-toggle-pill${element.bold ? ' ppt-toggle-pill--active' : ''}`}
                            onClick={() => !blocked && patch({ bold: !element.bold })}
                          >
                            <Text className="ppt-toggle-pill-text">{t('ppt.bold')}</Text>
                          </View>
                        </View>
                      </View>

                      <View className="ppt-section">
                        <View className="ppt-segment-row">
                          {fonts.map((font, i) => (
                            <View
                              key={font}
                              className={`ppt-segment${
                                element.fontFamily === font ? ' ppt-segment--active' : ''
                              }`}
                              onClick={() => !blocked && patch({ fontFamily: font })}
                            >
                              <Text className="ppt-segment-text">{t(`ppt.font${i}`)}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      <View className="ppt-section">
                        <View className="ppt-segment-row">
                          {(['left', 'center', 'right'] as const).map(align => (
                            <View
                              key={align}
                              className={`ppt-segment${
                                (element.align || 'left') === align ? ' ppt-segment--active' : ''
                              }`}
                              onClick={() => !blocked && patch({ align })}
                            >
                              <Text className="ppt-segment-text">{t(`ppt.${align}`)}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      <ColorPickerField
                        label={t('ppt.color')}
                        value={element.color || '#F5F8FC'}
                        swatches={TEXT_SWATCHES}
                        disabled={blocked}
                        onChange={color => patch({ color })}
                      />
                    </>
                  ) : element.type === 'shape' ? (
                    <>
                      <ColorPickerField
                        label={t('ppt.fill')}
                        value={element.fill || '#60DDCC'}
                        swatches={TEXT_SWATCHES}
                        disabled={blocked}
                        onChange={fill => patch({ fill })}
                      />
                      <ColorPickerField
                        label={t('ppt.stroke')}
                        value={element.stroke || '#60DDCC'}
                        swatches={TEXT_SWATCHES}
                        disabled={blocked}
                        onChange={stroke => patch({ stroke })}
                      />
                    </>
                  ) : element.type === 'image' ? (
                    <Button
                      block
                      variant="secondary"
                      disabled={blocked}
                      loading={uploading}
                      onClick={upload}
                    >
                      {t('ppt.replaceImage')}
                    </Button>
                  ) : (
                    <Text className="ppt-hint">{t('ppt.vector')}</Text>
                  )}
                </View>
              ) : (
                <View className="ppt-empty-panel">
                  <Text className="ppt-hint">{t('ppt.noSelection')}</Text>
                  <View className="ppt-add-row">
                    <View
                      className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                      hoverClass="ppt-add-pill--pressed"
                      onClick={() => !blocked && add('text')}
                    >
                      <Text className="ppt-add-pill-text">+ {t('ppt.addText')}</Text>
                    </View>
                    <View
                      className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                      hoverClass="ppt-add-pill--pressed"
                      onClick={() => !blocked && add('shape')}
                    >
                      <Text className="ppt-add-pill-text">+ {t('ppt.addShape')}</Text>
                    </View>
                    <View
                      className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                      hoverClass="ppt-add-pill--pressed"
                      onClick={() => !blocked && void upload()}
                    >
                      <Text className="ppt-add-pill-text">+ {t('ppt.addImage')}</Text>
                    </View>
                  </View>
                </View>
              )
            ) : null}

            {tab === 'layers' && page.layout === 'canvas' ? (
              <View className="ppt-panel">
                <View className="ppt-add-row">
                  <View
                    className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                    hoverClass="ppt-add-pill--pressed"
                    onClick={() => !blocked && add('text')}
                  >
                    <Text className="ppt-add-pill-text">+ {t('ppt.addText')}</Text>
                  </View>
                  <View
                    className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                    hoverClass="ppt-add-pill--pressed"
                    onClick={() => !blocked && add('shape')}
                  >
                    <Text className="ppt-add-pill-text">+ {t('ppt.addShape')}</Text>
                  </View>
                  <View
                    className={`ppt-add-pill${blocked ? ' ppt-add-pill--disabled' : ''}`}
                    hoverClass="ppt-add-pill--pressed"
                    onClick={() => !blocked && void upload()}
                  >
                    <Text className="ppt-add-pill-text">
                      + {t(element?.type === 'image' ? 'ppt.replaceImage' : 'ppt.addImage')}
                    </Text>
                  </View>
                </View>

                <View className="ppt-layer-list">
                  {elements.map((el, i) => (
                    <View
                      key={i}
                      className={`ppt-layer-item${selected === i ? ' ppt-layer-item--selected' : ''}`}
                      onClick={() => {
                        if (!blocked) {
                          setSelected(i)
                        }
                      }}
                    >
                      <View className="ppt-layer-index">
                        <Text className="ppt-layer-index-text">{i + 1}</Text>
                      </View>
                      <View className="ppt-layer-info">
                        <Text className="ppt-layer-title">
                          {el.text?.replace(/\s+/g, ' ').slice(0, 24) || t(`ppt.types.${el.type}`)}
                        </Text>
                        <Text className="ppt-layer-type">{t(`ppt.types.${el.type}`)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {tab === 'layout' && page.layout === 'canvas' ? (
              element ? (
                <View className="ppt-panel">
                  <View className="ppt-coord-grid">
                    {(['x', 'y', 'width', 'height'] as const).map(key => (
                      <View key={key} className="ppt-coord-cell">
                        <Text className="ppt-coord-label">{t(`ppt.${key}`)}</Text>
                        <Input
                          className="ppt-coord-input"
                          disabled={blocked}
                          type="digit"
                          value={String(Math.round(element[key]))}
                          onInput={event => patch({ [key]: Number(event.detail.value) })}
                        />
                      </View>
                    ))}
                  </View>

                  <View className="ppt-action-grid">
                    <View
                      className={`ppt-action-btn${blocked ? ' ppt-action-btn--disabled' : ''}`}
                      hoverClass="ppt-action-btn--pressed"
                      onClick={() => !blocked && reorder(true)}
                    >
                      <Text className="ppt-action-btn-text">{t('ppt.front')}</Text>
                    </View>
                    <View
                      className={`ppt-action-btn${blocked ? ' ppt-action-btn--disabled' : ''}`}
                      hoverClass="ppt-action-btn--pressed"
                      onClick={() => !blocked && reorder(false)}
                    >
                      <Text className="ppt-action-btn-text">{t('ppt.back')}</Text>
                    </View>
                    <View
                      className={`ppt-action-btn${blocked ? ' ppt-action-btn--disabled' : ''}`}
                      hoverClass="ppt-action-btn--pressed"
                      onClick={duplicateSelected}
                    >
                      <Text className="ppt-action-btn-text">{t('ppt.duplicate')}</Text>
                    </View>
                    <View
                      className={`ppt-action-btn ppt-action-btn--danger${blocked ? ' ppt-action-btn--disabled' : ''}`}
                      hoverClass="ppt-action-btn--pressed"
                      onClick={removeSelected}
                    >
                      <Text className="ppt-action-btn-text ppt-action-btn-text--danger">
                        {t('ppt.remove')}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : (
                <Text className="ppt-hint">{t('ppt.noSelection')}</Text>
              )
            ) : null}

            {tab === 'page' ? (
              <View className="ppt-panel">
                <View className="ppt-section">
                  <Text className="ppt-section-label">{t('ppt.pageTitle')}</Text>
                  <Input
                    className="ppt-input"
                    disabled={blocked}
                    value={page.title}
                    onInput={event => commit({ ...page, title: event.detail.value })}
                  />
                </View>

                <ColorPickerField
                  label={t('ppt.background')}
                  value={page.background || data.deck.palette?.background || '#0B192B'}
                  swatches={BG_SWATCHES}
                  disabled={blocked}
                  onChange={background => commit({ ...page, background })}
                />

                <View className="ppt-section">
                  <Text className="ppt-section-label">{t('ppt.notes')}</Text>
                  <Textarea
                    className="ppt-textarea"
                    disabled={blocked}
                    maxlength={-1}
                    value={page.notes || ''}
                    onInput={event => commit({ ...page, notes: event.detail.value })}
                  />
                </View>

                {page.layout === 'canvas' ? (
                  <Text className="ppt-hint">{t('ppt.editHint')}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </View>
  )
}
