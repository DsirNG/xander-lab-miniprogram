import { Image, Input, ScrollView, Text, Textarea, View } from '@tarojs/components'
import Taro, { useRouter, useDidHide } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { ThemeView } from '@/components/ThemeView'
import { NavBar } from '@/components/NavBar'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/Skeleton'
import { PresentationImage } from '@/components/PresentationImage'
import { usePresentation } from '@/hooks/usePresentation'
import {
  activePresentation,
  openPresentation,
  presentationId,
  safeMedia,
  type Slide,
  type SlideElement,
  type Presentation,
} from '@/api/presentation'
import { agentApi } from '@/api/agent'
import { getSessionVersion } from '@/utils/privateCache'
import { t, useLocale } from '@/i18n'
import { constrain, fonts, historyStep, patchElement, type History } from './model'
import './index.scss'

export default function PresentationPage() {
  useLocale()
  const id = presentationId(useRouter().params.id) || '',
    { data, error, busy, mutate, reload } = usePresentation(id)
  const [page, setPage] = useState(0),
    [editing, setEditing] = useState<{
      slide: Slide
      data: Presentation
      preview: string
      page: number
    } | null>(null),
    [fileBusy, setFileBusy] = useState(false),
    [fileError, setFileError] = useState(false)
  const fileLock = useRef(false)
  const slide = data?.deck.slides[Math.min(page, (data?.deck.slides.length || 1) - 1)],
    active = !!data && activePresentation(data.status)
  const preview = data?.status === 'completed' ? safeMedia(data.files?.previews?.[page]?.url) : ''
  const file = async (share: boolean) => {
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
  return (
    <ThemeView className="ppt-page">
      <NavBar title={data?.deck.title || t('ppt.title')} showBack />
      {!id ? (
        <Text className="ppt-error">{t('ppt.invalid')}</Text>
      ) : !data && !error ? (
        <Skeleton layout="articleDetail" />
      ) : null}
      {error || fileError ? (
        <View className="ppt-notice">
          <Text>{t('ppt.syncFailed')}</Text>
          <Button size="sm" onClick={reload}>
            {t('ppt.refresh')}
          </Button>
        </View>
      ) : null}
      {data && slide ? (
        <ScrollView scrollY className="ppt-scroll">
          <View className="ppt-body">
            <Text className="ppt-status">
              {t(`ppt.status.${data.status}`)} ·{' '}
              {t('ppt.saved', { count: data.deck.slides.length, version: data.version })}
            </Text>
            {data.error ? <Text className="ppt-error">{data.error}</Text> : null}
            {editing ? (
              <SlideEditor
                key={`${id}-${editing.page}`}
                slide={editing.slide}
                data={editing.data}
                preview={editing.preview}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={async next => {
                  if (
                    await mutate('revise', {
                      expectedVersion: editing.data.currentVersion,
                      slideIndex: editing.page,
                      slide: next,
                    })
                  )
                    setEditing(null)
                }}
              />
            ) : (
              <>
                {preview ? (
                  <PresentationImage
                    src={preview}
                    onClick={() =>
                      Taro.previewImage({
                        current: preview,
                        urls: (data.files?.previews || [])
                          .map(p => safeMedia(p.url))
                          .filter(Boolean),
                      })
                    }
                  />
                ) : (
                  <View className="ppt-pending">
                    <Text>{t(active ? 'ppt.processing' : 'ppt.notReady')}</Text>
                  </View>
                )}
                <View className="ppt-toolbar">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page === 0}
                    onClick={() => setPage(v => v - 1)}
                  >
                    {t('ppt.previous')}
                  </Button>
                  <Text>
                    {page + 1} / {data.deck.slides.length}
                  </Text>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= data.deck.slides.length - 1}
                    onClick={() => setPage(v => v + 1)}
                  >
                    {t('ppt.next')}
                  </Button>
                </View>
                <ScrollView scrollX className="ppt-thumbnails">
                  <View className="ppt-thumbnail-row">
                    {data.deck.slides.map((item, i) => (
                      <View
                        key={i}
                        className={`ppt-thumbnail ${i === page ? 'selected' : ''}`}
                        onClick={() => setPage(i)}
                      >
                        {data.status === 'completed' &&
                        safeMedia(data.files?.previews?.[i]?.url) ? (
                          <Image src={safeMedia(data.files?.previews?.[i]?.url)} mode="aspectFit" />
                        ) : null}
                        <Text>
                          {i + 1}. {item.title}
                        </Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
                <View className="ppt-toolbar">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={reload}>
                    {t('ppt.refresh')}
                  </Button>
                  {active ? (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      loading={busy}
                      onClick={() => mutate('cancel', { expectedVersion: data.currentVersion })}
                    >
                      {t('ppt.cancel')}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => setEditing({ slide, data, preview, page })}
                    >
                      {t('ppt.edit')}
                    </Button>
                  )}
                  {['failed', 'cancelled'].includes(data.status) ? (
                    <Button
                      size="sm"
                      disabled={busy}
                      loading={busy}
                      onClick={() => mutate('retry', { expectedVersion: data.currentVersion })}
                    >
                      {t('ppt.retry')}
                    </Button>
                  ) : null}
                </View>
                {data.status === 'completed' ? (
                  <View className="ppt-toolbar">
                    <Button
                      size="sm"
                      disabled={fileBusy}
                      loading={fileBusy}
                      onClick={() => file(false)}
                    >
                      {t('ppt.download')}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={fileBusy}
                      onClick={() => file(true)}
                    >
                      {t('ppt.share')}
                    </Button>
                  </View>
                ) : null}
                {slide.notes ? (
                  <View className="ppt-notice">
                    <Text>{slide.notes}</Text>
                  </View>
                ) : null}
                {slide.sources?.length ? (
                  <View className="ppt-sources">
                    <Text>{t('ppt.sources')}</Text>
                    {slide.sources.map((source, i) => (
                      <Text
                        key={i}
                        className="ppt-source"
                        onClick={() => Taro.setClipboardData({ data: source.url })}
                      >
                        {source.title} ↗
                      </Text>
                    ))}
                  </View>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      ) : null}
    </ThemeView>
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
  const [history, setHistory] = useState<History>({ past: [], present: slide, future: [] }),
    [selected, setSelected] = useState(0),
    [draft, setDraft] = useState<Slide | null>(null),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState(false),
    [localAssets, setLocalAssets] = useState(data.assets || [])
  const life = useRef(true),
    uploadLock = useRef(false),
    drag = useRef<{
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
  const page = draft || history.present,
    elements = page.elements || [],
    element = elements[selected],
    blocked = busy || uploading,
    scale = Math.max(0.1, Math.min(1, (Taro.getWindowInfo().windowWidth - 32) / 1280))
  const commit = (next: Slide) => {
    setHistory(state => historyStep(state, { type: 'change', slide: next }))
    setDraft(null)
  }
  const patch = (change: Partial<SlideElement>) => {
    if (element) commit(patchElement(page, selected, change))
  }
  const reorder = (front: boolean) => {
    if (!element) return
    const rest = elements.filter((_, i) => i !== selected)
    commit({ ...page, elements: front ? [...rest, element] : [element, ...rest] })
    setSelected(front ? rest.length : 0)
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
      if (element?.type === 'image')
        commit({ ...page, elements: elements.map((item, i) => (i === selected ? el : item)) })
      else {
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
  const field = (
    label: string,
    value: string | number,
    onChange: (value: string) => void,
    numeric = false,
  ) => (
    <View className="ppt-field">
      <Text>{label}</Text>
      <Input
        disabled={blocked}
        type={numeric ? 'digit' : 'text'}
        value={String(value)}
        onInput={event => onChange(event.detail.value)}
      />
    </View>
  )
  const touch = (event: any, index: number, resize = false) => {
    if (blocked) return
    event.stopPropagation()
    const point = event.touches[0]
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
    const point = event.touches[0],
      dx = (point.clientX - start.x) / scale,
      dy = (point.clientY - start.y) / scale
    const change = start.resize
      ? { width: start.el.width + dx, height: start.el.height + dy }
      : { x: start.el.x + dx, y: start.el.y + dy }
    start.latest = patchElement(start.slide, start.index, change)
    setDraft(start.latest)
  }
  const svgCrop = (el: SlideElement) => {
    const original = slide.elements?.find(item => item.type === 'svg' && item.svg === el.svg) || el
    const sx = el.width / original.width,
      sy = el.height / original.height
    return {
      position: 'absolute' as const,
      width: `${1280 * sx}px`,
      height: `${720 * sy}px`,
      left: `-${original.x * sx}px`,
      top: `-${original.y * sy}px`,
    }
  }
  const end = () => {
    if (drag.current) {
      commit(drag.current.latest)
      drag.current = null
    }
  }
  return (
    <View className="ppt-editor">
      <Text className="ppt-hint">{t('ppt.editHint')}</Text>
      <View className="ppt-toolbar">
        <Button
          size="sm"
          variant="secondary"
          disabled={blocked || !history.past.length}
          onClick={() => {
            setDraft(null)
            setHistory(s => historyStep(s, { type: 'undo' }))
          }}
        >
          {t('ppt.undo')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={blocked || !history.future.length}
          onClick={() => {
            setDraft(null)
            setHistory(s => historyStep(s, { type: 'redo' }))
          }}
        >
          {t('ppt.redo')}
        </Button>
      </View>
      {page.layout === 'canvas' ? (
        <>
          <View className="ppt-scene-host" style={{ height: `${720 * scale}px` }}>
            <View
              className="ppt-scene"
              style={{
                width: '1280px',
                height: '720px',
                transform: `scale(${scale})`,
                background: page.background || data.deck.palette?.background || '#0B192B',
              }}
            >
              {elements.map((el, index) => (
                <View
                  key={index}
                  className={`ppt-element ${selected === index ? 'selected' : ''}`}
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
                  onClick={() => setSelected(index)}
                >
                  {el.type === 'text' ? (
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
                  ) : el.type === 'shape' ? (
                    <View
                      style={{
                        width: '100%',
                        height: '100%',
                        boxSizing: 'border-box',
                        background:
                          el.shape === 'line'
                            ? el.stroke || 'transparent'
                            : el.fill || 'transparent',
                        border:
                          el.shape === 'line'
                            ? undefined
                            : `${el.strokeWidth || 0}px solid ${el.stroke || 'transparent'}`,
                        borderRadius: el.shape === 'ellipse' ? '50%' : `${el.radius || 0}px`,
                      }}
                    />
                  ) : el.type === 'image' ? (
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
                  ) : preview ? (
                    <View className="ppt-svg-crop">
                      <Image src={preview} style={svgCrop(el)} />
                    </View>
                  ) : (
                    <Text>{t('ppt.vector')}</Text>
                  )}
                  {selected === index ? (
                    <View
                      className="ppt-resize"
                      onTouchStart={event => touch(event, index, true)}
                      onTouchMove={move}
                      onTouchEnd={end}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          </View>
          <ScrollView scrollX>
            <View className="ppt-toolbar ppt-layers">
              {elements.map((el, i) => (
                <Button
                  key={i}
                  size="sm"
                  variant={selected === i ? 'primary' : 'secondary'}
                  disabled={blocked}
                  onClick={() => setSelected(i)}
                >
                  {i + 1}. {el.text?.slice(0, 12) || t(`ppt.types.${el.type}`)}
                </Button>
              ))}
            </View>
          </ScrollView>
          <View className="ppt-toolbar">
            <Button size="sm" variant="secondary" disabled={blocked} onClick={() => add('text')}>
              {t('ppt.addText')}
            </Button>
            <Button size="sm" variant="secondary" disabled={blocked} onClick={() => add('shape')}>
              {t('ppt.addShape')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={blocked}
              loading={uploading}
              onClick={upload}
            >
              {t(element?.type === 'image' ? 'ppt.replaceImage' : 'ppt.addImage')}
            </Button>
          </View>
          {element ? (
            <View className="ppt-inspector">
              {element.type === 'text' ? (
                <>
                  <Text>{t('ppt.text')}</Text>
                  <Textarea
                    disabled={blocked}
                    value={element.text || ''}
                    maxlength={-1}
                    onInput={event => patch({ text: event.detail.value })}
                  />
                  <View className="ppt-toolbar">
                    {fonts.map((font, i) => (
                      <Button
                        key={font}
                        size="sm"
                        disabled={blocked}
                        variant={element.fontFamily === font ? 'primary' : 'secondary'}
                        onClick={() => patch({ fontFamily: font })}
                      >
                        {t(`ppt.font${i}`)}
                      </Button>
                    ))}
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={blocked}
                      onClick={() => patch({ bold: !element.bold })}
                    >
                      {t('ppt.bold')}
                    </Button>
                  </View>
                  {field(
                    t('ppt.fontSize'),
                    element.fontSize || 28,
                    value => patch({ fontSize: Math.max(8, Math.min(200, Number(value) || 8)) }),
                    true,
                  )}
                  {field(t('ppt.color'), element.color || '#F5F8FC', value =>
                    patch({ color: value }),
                  )}
                  <View className="ppt-toolbar">
                    {(['left', 'center', 'right'] as const).map(align => (
                      <Button
                        key={align}
                        size="sm"
                        variant="secondary"
                        disabled={blocked}
                        onClick={() => patch({ align })}
                      >
                        {t(`ppt.${align}`)}
                      </Button>
                    ))}
                  </View>
                </>
              ) : null}
              {(['x', 'y', 'width', 'height'] as const).map(key => (
                <View key={key}>
                  {field(
                    t(`ppt.${key}`),
                    element[key],
                    value => patch({ [key]: Number(value) }),
                    true,
                  )}
                </View>
              ))}
              {element.type === 'shape' ? (
                <>
                  {field(t('ppt.fill'), element.fill || '#60DDCC', value => patch({ fill: value }))}
                  {field(t('ppt.stroke'), element.stroke || '#60DDCC', value =>
                    patch({ stroke: value }),
                  )}
                </>
              ) : null}
              <View className="ppt-toolbar">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={blocked}
                  onClick={() => reorder(true)}
                >
                  {t('ppt.front')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={blocked}
                  onClick={() => reorder(false)}
                >
                  {t('ppt.back')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={blocked}
                  onClick={() => {
                    commit({
                      ...page,
                      elements: [
                        ...elements,
                        constrain(element, { x: element.x + 16, y: element.y + 16 }),
                      ],
                    })
                    setSelected(elements.length)
                  }}
                >
                  {t('ppt.duplicate')}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={blocked}
                  onClick={() => {
                    commit({ ...page, elements: elements.filter((_, i) => i !== selected) })
                    setSelected(0)
                  }}
                >
                  {t('ppt.remove')}
                </Button>
              </View>
            </View>
          ) : null}
        </>
      ) : (
        <Text className="ppt-hint">{t('ppt.legacy')}</Text>
      )}
      {field(t('ppt.pageTitle'), page.title, value => commit({ ...page, title: value }))}
      {field(
        t('ppt.background'),
        page.background || data.deck.palette?.background || '#0B192B',
        value => commit({ ...page, background: value }),
      )}
      <Text>{t('ppt.notes')}</Text>
      <Textarea
        disabled={blocked}
        maxlength={-1}
        value={page.notes || ''}
        onInput={event => commit({ ...page, notes: event.detail.value })}
      />
      {error ? <Text className="ppt-error">{t('ppt.uploadFailed')}</Text> : null}
      <View className="ppt-toolbar">
        <Button disabled={blocked} loading={busy} onClick={() => onSave(page)}>
          {t('ppt.save')}
        </Button>
        <Button variant="secondary" disabled={blocked} onClick={onCancel}>
          {t('ppt.discard')}
        </Button>
      </View>
    </View>
  )
}
