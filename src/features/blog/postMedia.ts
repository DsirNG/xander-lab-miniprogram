import { API_ORIGIN } from '@/api/http'
import type { Article } from '@/api/blog'

export type PostKind = 'article' | 'image_text'

export type ArticleMediaInfo = {
  kind: PostKind
  images: string[]
  coverImage: string | null
}

export type MarkdownBlock =
  | { type: 'markdown'; content: string }
  | { type: 'image'; url: string; alt: string }

const IMAGE_TEXT_TYPE_SET = new Set([
  'picture',
  'newspic',
  'image_text',
  'image-text',
  'imagetext',
  'gallery',
  'photo',
  'photos',
  'moment',
  'graphic',
  '图文',
])

const IMAGE_TEXT_TAXONOMY_SET = new Set(['图文', '图集', 'image-text', 'image_text', 'gallery'])

const MARKDOWN_IMAGE_GLOBAL = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g
const HTML_IMAGE_GLOBAL = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi
const STANDALONE_IMAGE_LINE = /^\s*!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)\s*$/

const PICTURE_MARKER_RE = /<!--\s*post[_-]?type\s*:\s*(?:picture|newspic|gallery)\s*-->/i
const ARTICLE_MARKER_RE = /<!--\s*post[_-]?type\s*:\s*article\s*-->/i
const FRONTMATTER_PICTURE_RE =
  /^---\s*[\r\n]+[\s\S]*?\b(?:type|postType|post_type)\s*:\s*(?:picture|newspic|gallery)\b[\s\S]*?[\r\n]+---/i
const FRONTMATTER_ARTICLE_RE =
  /^---\s*[\r\n]+[\s\S]*?\b(?:type|postType|post_type)\s*:\s*article\b[\s\S]*?[\r\n]+---/i

export function normalizeMediaUrl(url: string | null | undefined, origin = API_ORIGIN): string {
  const trimmed = (url || '').trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  if (trimmed.startsWith('data:')) return trimmed
  return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`
}

function appendUnique(list: string[], seen: Set<string>, raw: string | null | undefined, origin: string) {
  const normalized = normalizeMediaUrl(raw, origin)
  if (!normalized || seen.has(normalized)) return
  seen.add(normalized)
  list.push(normalized)
}

export function extractMarkdownImages(
  content: string | null | undefined,
  origin = API_ORIGIN,
): string[] {
  if (!content) return []
  const urls: string[] = []
  const seen = new Set<string>()
  const text = content.replace(/\r\n/g, '\n')

  for (const match of text.matchAll(MARKDOWN_IMAGE_GLOBAL)) {
    appendUnique(urls, seen, match[2], origin)
  }
  for (const match of text.matchAll(HTML_IMAGE_GLOBAL)) {
    appendUnique(urls, seen, match[1], origin)
  }
  return urls
}

function plainTextLength(content: string | null | undefined): number {
  if (!content) return 0
  return content
    .replace(MARKDOWN_IMAGE_GLOBAL, '')
    .replace(HTML_IMAGE_GLOBAL, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#>*`~_\-\[\]()]/g, '')
    .replace(/\s+/g, '')
    .trim().length
}

function hasImageTextTaxonomy(
  article: Pick<Article, 'category' | 'categoryName' | 'tags'>,
): boolean {
  const candidates = [
    article.category,
    article.categoryName,
    ...(Array.isArray(article.tags) ? article.tags : []),
  ]
  return candidates.some(value => {
    const normalized = (value || '').trim().toLowerCase()
    return normalized ? IMAGE_TEXT_TAXONOMY_SET.has(normalized) : false
  })
}

export function resolveArticleMedia(
  article: Pick<
    Article,
    'postType' | 'images' | 'coverImage' | 'content' | 'category' | 'categoryName' | 'tags'
  >,
  origin = API_ORIGIN,
): ArticleMediaInfo {
  const images: string[] = []
  const seen = new Set<string>()

  if (Array.isArray(article.images)) {
    for (const url of article.images) appendUnique(images, seen, url, origin)
  }
  appendUnique(images, seen, article.coverImage, origin)
  for (const url of extractMarkdownImages(article.content, origin)) {
    appendUnique(images, seen, url, origin)
  }

  const explicitType = (article.postType || '').trim().toLowerCase()
  const content = article.content || ''
  const forcedArticle = ARTICLE_MARKER_RE.test(content) || FRONTMATTER_ARTICLE_RE.test(content)
  const markedPicture =
    !forcedArticle && (PICTURE_MARKER_RE.test(content) || FRONTMATTER_PICTURE_RE.test(content))
  let kind: PostKind = 'article'

  if (explicitType) {
    kind = !forcedArticle && IMAGE_TEXT_TYPE_SET.has(explicitType) ? 'image_text' : 'article'
  } else if (markedPicture && images.length > 0) {
    kind = 'image_text'
  } else if (Array.isArray(article.images) && article.images.length > 0 && !forcedArticle) {
    kind = 'image_text'
  } else if (images.length > 0 && hasImageTextTaxonomy(article) && !forcedArticle) {
    kind = 'image_text'
  } else if (!forcedArticle && (images.length >= 6 || (images.length >= 2 && plainTextLength(content) <= 800))) {
    kind = 'image_text'
  }

  return {
    kind,
    images,
    coverImage: images[0] || null,
  }
}

export function stripImagesFromMarkdown(
  content: string | null | undefined,
  urlsToStrip: readonly string[],
  origin = API_ORIGIN,
): string {
  if (!content) return ''
  if (urlsToStrip.length === 0) return content.trim()
  const stripSet = new Set(urlsToStrip.map(url => normalizeMediaUrl(url, origin)).filter(Boolean))

  const withoutMd = content
    .replace(FRONTMATTER_PICTURE_RE, '')
    .replace(PICTURE_MARKER_RE, '')
    .replace(MARKDOWN_IMAGE_GLOBAL, (full, _alt, url) =>
      stripSet.has(normalizeMediaUrl(url, origin)) ? '' : full,
    )
  const withoutHtml = withoutMd.replace(HTML_IMAGE_GLOBAL, (full, url) =>
    stripSet.has(normalizeMediaUrl(url, origin)) ? '' : full,
  )

  return withoutHtml.replace(/\n{3,}/g, '\n\n').trim()
}

export function splitMarkdownBlocks(
  content: string | null | undefined,
  origin = API_ORIGIN,
): MarkdownBlock[] {
  if (!content) return []
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  let buffer: string[] = []
  let inFence = false

  const flush = () => {
    const chunk = buffer.join('\n').trim()
    if (chunk) blocks.push({ type: 'markdown', content: chunk })
    buffer = []
  }

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence
      buffer.push(line)
      continue
    }
    if (!inFence) {
      const match = line.match(STANDALONE_IMAGE_LINE)
      if (match) {
        const url = normalizeMediaUrl(match[2], origin)
        if (url) {
          flush()
          blocks.push({ type: 'image', url, alt: match[1] || '' })
          continue
        }
      }
    }
    buffer.push(line)
  }

  flush()
  return blocks
}
