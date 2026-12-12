import Taro from '@tarojs/taro'
import { isH5, openRemoteFile } from '@/utils/h5Delivery'

export type ArtifactFile = {
  path: string
  content: string
  contentType?: string
  url?: string
}

export type ArtifactPayload = {
  name?: string
  summary?: string
  format?: string
  files: ArtifactFile[]
}

export type ArtifactKind =
  | 'svg'
  | 'image'
  | 'markdown'
  | 'csv'
  | 'html'
  | 'json'
  | 'code'
  | 'document'
  | 'text'

const DOCUMENT_EXTS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'])
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'])
const MARKDOWN_EXTS = new Set(['md', 'markdown', 'mdx'])
const CSV_EXTS = new Set(['csv', 'tsv'])
const HTML_EXTS = new Set(['html', 'htm'])
const CODE_EXTS = new Set([
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'java',
  'go',
  'rs',
  'c',
  'cpp',
  'h',
  'cs',
  'rb',
  'php',
  'swift',
  'kt',
  'css',
  'scss',
  'less',
  'sql',
  'sh',
  'bash',
  'zsh',
  'yaml',
  'yml',
  'toml',
  'xml',
  'vue',
  'svelte',
  'abc',
  'mermaid',
  'mmd',
])

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function getFileExtension(path = ''): string {
  const clean = String(path).split(/[?#]/)[0].split(/[\\/]/).pop() || ''
  return clean.includes('.') ? (clean.split('.').pop() || '').toLowerCase() : ''
}

export function getFileBaseName(path = ''): string {
  return String(path).split(/[?#]/)[0].split(/[\\/]/).pop() || 'file.txt'
}

export function isDocumentExtension(ext: string): boolean {
  return DOCUMENT_EXTS.has(ext.toLowerCase())
}

export function detectArtifactKind(file: ArtifactFile): ArtifactKind {
  const ext = getFileExtension(file.path)
  const contentType = (file.contentType || '').toLowerCase()
  if (ext === 'svg' || contentType.includes('image/svg')) return 'svg'
  if (IMAGE_EXTS.has(ext) || (contentType.startsWith('image/') && !contentType.includes('svg'))) {
    return 'image'
  }
  if (DOCUMENT_EXTS.has(ext)) return 'document'
  if (MARKDOWN_EXTS.has(ext) || contentType.includes('markdown')) return 'markdown'
  if (CSV_EXTS.has(ext) || contentType.includes('csv')) return 'csv'
  if (HTML_EXTS.has(ext) || contentType.includes('text/html')) return 'html'
  if (ext === 'json' || contentType.includes('application/json')) return 'json'
  if (CODE_EXTS.has(ext)) return 'code'
  const trimmed = (file.content || '').trim()
  if (/^<svg[\s>]/i.test(trimmed)) return 'svg'
  if (/^<!doctype\s+html|^<html[\s>]/i.test(trimmed)) return 'html'
  return 'text'
}

function utf8Bytes(input: string): Uint8Array {
  const bytes: number[] = []
  for (let i = 0; i < input.length; i += 1) {
    let code = input.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000
        i += 1
      }
    }
    if (code < 0x80) {
      bytes.push(code)
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      )
    }
  }
  return new Uint8Array(bytes)
}

export function encodeUtf8Base64(input: string): string {
  const bytes = utf8Bytes(input)
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    const triple = (a << 16) | (b << 8) | c
    out += BASE64_CHARS[(triple >> 18) & 0x3f]
    out += BASE64_CHARS[(triple >> 12) & 0x3f]
    out += i + 1 < bytes.length ? BASE64_CHARS[(triple >> 6) & 0x3f] : '='
    out += i + 2 < bytes.length ? BASE64_CHARS[triple & 0x3f] : '='
  }
  return out
}

export function extractSvgMarkup(raw: string): string {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return ''
  const match = trimmed.match(/<svg[\s\S]*<\/svg>/i)
  let svg = match ? match[0] : trimmed
  if (!/^<svg[\s>]/i.test(svg)) return ''
  if (!/\bxmlns\s*=/i.test(svg.slice(0, svg.indexOf('>') + 1))) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"')
  }
  return svg
}

export function svgToDataUri(raw: string): string {
  const svg = extractSvgMarkup(raw)
  if (!svg) return ''
  return `data:image/svg+xml;base64,${encodeUtf8Base64(svg)}`
}

export function hasSvgAnimation(raw: string): boolean {
  return /<animate(?:Transform|Motion)?\b|<set\b|@keyframes\b|\banimation(?:-name)?\s*:|<script\b/i.test(
    raw || '',
  )
}

export function parseCsvTable(
  content: string,
  delimiter = ',',
  maxRows = 200,
): { headers: string[]; rows: string[][]; truncated: boolean } {
  const text = String(content || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  if (!text) return { headers: [], rows: [], truncated: false }
  const parsed: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (ch === '\n') {
      row.push(cell.trim())
      if (row.some(Boolean)) parsed.push(row)
      row = []
      cell = ''
      if (parsed.length > maxRows) break
    } else {
      cell += ch
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim())
    if (row.some(Boolean)) parsed.push(row)
  }

  if (!parsed.length) return { headers: [], rows: [], truncated: false }
  const headers = parsed[0]
  const dataRows = parsed.slice(1, maxRows + 1)
  return {
    headers,
    rows: dataRows,
    truncated: parsed.length > maxRows + 1,
  }
}

export function sanitizeHtmlForRichText(raw: string): string {
  const input = String(raw || '')
  const bodyMatch = input.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
  let html = bodyMatch ? bodyMatch[1] : input
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(?:object|embed|link|meta|title|head)[\s\S]*?(?:<\/(?:object|embed|title|head)>|>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .trim()
  return html
}

export function formatJsonContent(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

export function formatByteSize(content: string): string {
  const bytes = utf8Bytes(content || '').length
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function countLines(content: string): number {
  if (!content) return 0
  return content.replace(/\r\n/g, '\n').split('\n').length
}

export function isRichPreviewKind(kind: ArtifactKind): boolean {
  return (
    kind === 'svg' ||
    kind === 'image' ||
    kind === 'markdown' ||
    kind === 'csv' ||
    kind === 'html'
  )
}

export async function openOrShareArtifactFile(file: ArtifactFile): Promise<void> {
  if (isH5()) {
    // No WeChat file APIs in the APK: hosted files go to the system, inline text is copied.
    if (file.url) openRemoteFile(file.url)
    else if (isDocumentExtension(getFileExtension(file.path))) throw new Error('binary-document-missing')
    else await Taro.setClipboardData({ data: file.content || '' })
    return
  }
  const ext = getFileExtension(file.path)
  const isDoc = isDocumentExtension(ext)
  let localPath = ''

  if (file.url) {
    const downloaded = await Taro.downloadFile({ url: file.url })
    if (downloaded.statusCode !== 200 || !downloaded.tempFilePath) throw new Error('download')
    localPath = downloaded.tempFilePath
  } else {
    if (isDoc) throw new Error('binary-document-missing')
    const safeName = getFileBaseName(file.path).replace(/[^\w.\-\u3400-\u9fff]/g, '_')
    localPath = `${Taro.env.USER_DATA_PATH}/artifact-${Date.now()}-${safeName}`
    const fs = Taro.getFileSystemManager()
    await new Promise<void>((resolve, reject) =>
      fs.writeFile({
        filePath: localPath,
        data: file.content,
        encoding: 'utf8',
        success: () => resolve(),
        fail: reject,
      }),
    )
  }

  if (isDoc) {
    await Taro.openDocument({
      filePath: localPath,
      fileType: ext as 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx' | 'ppt' | 'pptx',
      showMenu: true,
    })
  } else if (typeof Taro.shareFileMessage === 'function') {
    await Taro.shareFileMessage({
      filePath: localPath,
      fileName: getFileBaseName(file.path),
    })
  } else {
    await Taro.setClipboardData({ data: file.content || file.url || '' })
  }
}

type ActiveArtifactState = {
  artifact: ArtifactPayload
  initialIndex: number
}

let activePreview: ActiveArtifactState | null = null

export function setActiveArtifactPreview(artifact: ArtifactPayload, initialIndex = 0): void {
  activePreview = {
    artifact,
    initialIndex: Math.max(0, Math.min(initialIndex, Math.max(0, artifact.files.length - 1))),
  }
}

export function getActiveArtifactPreview(): ActiveArtifactState | null {
  return activePreview
}

export async function openArtifactPreview(
  artifact: ArtifactPayload,
  initialIndex = 0,
): Promise<void> {
  setActiveArtifactPreview(artifact, initialIndex)
  await Taro.navigateTo({ url: '/pages/artifact-preview/index' })
}
