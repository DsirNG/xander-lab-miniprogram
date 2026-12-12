import Taro from '@tarojs/taro'
import { isH5, openRemoteFile } from '@/utils/h5Delivery'
import { request } from './http'
import { getSessionVersion } from '@/utils/privateCache'
import { t } from '@/i18n'
export type SlideElement = {
  type: 'text' | 'shape' | 'image' | 'svg'
  x: number
  y: number
  width: number
  height: number
  text?: string
  fontSize?: number
  fontFamily?: string
  color?: string
  bold?: boolean
  align?: 'left' | 'center' | 'right'
  fill?: string
  stroke?: string
  strokeWidth?: number
  shape?: string
  radius?: number
  opacity?: number
  assetId?: number
  attachmentId?: number
  alt?: string
  fit?: 'cover' | 'contain'
  svg?: string
}
export type Slide = {
  title: string
  layout: string
  background?: string
  notes?: string
  elements?: SlideElement[]
  sources?: { title: string; url: string }[]
  [key: string]: unknown
}
export type Presentation = {
  id: string
  version: number
  currentVersion: number
  status: string
  error?: string
  deck: {
    title: string
    slides: Slide[]
    palette?: { background?: string; foreground?: string; accent?: string }
  }
  files?: { pptx?: { url: string }; previews?: { url: string }[] }
  assets?: { key: string; url: string }[]
}
export const presentationTools = new Set([
  'create_presentation',
  'get_presentation',
  'revise_presentation_slide',
  'retry_presentation',
])
export const presentationSupportTools = new Set([
  'prepare_presentation_image',
  'search_presentation_images',
  'import_presentation_image',
  'report_presentation_progress',
])
export const activePresentation = (status: string) =>
  ['queued', 'rendering', 'uploading'].includes(status)
export function presentationId(raw: unknown) {
  const id = typeof raw === 'string' ? raw.trim().replace(/-/g, '').toLowerCase() : ''
  return /^[a-f0-9]{32}$/.test(id) ? id : null
}
export function presentationResult(raw: unknown): Presentation | null {
  let value: any = raw
  for (let i = 0; i < 5; i++) {
    if (!value || typeof value !== 'object') return null
    const id = presentationId(value.id)
    if (id && Array.isArray(value.deck?.slides)) return { ...value, id }
    value = value.result || value.data
  }
  return null
}
export const safeMedia = (value: unknown) =>
  typeof value === 'string' && /^https:\/\/[^/@\s]+(?:\/|$)/i.test(value) ? value : ''
const base = '/api/agent/presentations'
export const presentationApi = {
  get: (id: string) => request<Presentation>(`${base}/${presentationId(id) || 'invalid'}`),
  action: (id: string, action: 'revise' | 'retry' | 'cancel', input: Record<string, unknown>) =>
    request<Presentation>(`${base}/${presentationId(id) || 'invalid'}/${action}`, {
      method: 'POST',
      data: { ...input, requestId: `mp-${Date.now()}-${Math.random().toString(36).slice(2)}` },
    }),
}
/** Refresh the signed URL immediately before downloading, never trust a stored chat URL. */
export async function openPresentation(id: string, share = false) {
  const session = getSessionVersion(),
    data = await presentationApi.get(id)
  const url = data.status === 'completed' ? safeMedia(data.files?.pptx?.url) : ''
  if (!url || session !== getSessionVersion()) throw new Error(t('ppt.notReady'))
  if (isH5()) return openRemoteFile(url)
  const file = await Taro.downloadFile({ url })
  if (session !== getSessionVersion() || file.statusCode !== 200 || !file.tempFilePath)
    throw new Error(t('ppt.downloadFailed'))
  if (share)
    await Taro.shareFileMessage({
      filePath: file.tempFilePath,
      fileName: `${data.deck.title.replace(/[\/:*?"<>|]/g, '_')}.pptx`,
    })
  else await Taro.openDocument({ filePath: file.tempFilePath, fileType: 'pptx', showMenu: true })
}
