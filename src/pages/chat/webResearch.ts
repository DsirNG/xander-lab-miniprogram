import { objectPayload } from './resultCardModel'

export type WebResearchSource = {
  sourceId: string
  url: string
  hostname: string
  title: string
  snippet: string
  publishedAt: string | null
  truncated: boolean
}

export type WebResearchPayload = {
  sources: WebResearchSource[]
  failed: boolean
  errorCode: string
  query: string
  url: string
}

export const isWebResearchTool = (tool?: string | null): boolean =>
  tool === 'search_web' || tool === 'read_webpage'

export function safeSourceUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2000) return ''
  try {
    const parsed = new URL(value)
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !parsed.username &&
      !parsed.password
      ? parsed.href
      : ''
  } catch {
    return ''
  }
}

function extractHostname(href: string): string {
  try {
    return new URL(href).hostname
  } catch {
    return href
  }
}

export function webResearchResult(raw: unknown): WebResearchPayload {
  const wrapper = objectPayload(raw)
  const result = objectPayload(wrapper.result ?? wrapper)
  const data = objectPayload(result.data ?? result)
  const seen = new Set<string>()
  const rawResults = Array.isArray(data.results) ? data.results : []
  const sources: WebResearchSource[] = rawResults.slice(0, 8).flatMap(entry => {
    const source = objectPayload(entry)
    const url = safeSourceUrl(source.url)
    if (!url || seen.has(url)) return []
    seen.add(url)
    const hostname = extractHostname(url)
    return [
      {
        sourceId: typeof source.sourceId === 'string' ? source.sourceId : url,
        url,
        hostname,
        title: typeof source.title === 'string' && source.title.trim() ? source.title.slice(0, 300) : hostname,
        snippet: typeof source.snippet === 'string' ? source.snippet.slice(0, 400) : '',
        publishedAt: typeof source.publishedAt === 'string' ? source.publishedAt : null,
        truncated: source.truncated === true,
      },
    ]
  })
  return {
    sources,
    failed: wrapper.ok === false || result.ok === false || data.ok === false,
    errorCode: typeof data.errorCode === 'string' ? data.errorCode : 'WEB_PROVIDER_UNAVAILABLE',
    query: typeof data.query === 'string' ? data.query.slice(0, 500) : '',
    url: safeSourceUrl(data.url || result.url || wrapper.url),
  }
}
