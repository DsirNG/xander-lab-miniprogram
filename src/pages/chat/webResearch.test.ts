import { describe, expect, it } from 'vitest'
import { isWebResearchTool, safeSourceUrl, webResearchResult } from './webResearch'

describe('webResearch', () => {
  it('recognizes web research tools and filters unsafe URLs', () => {
    expect(isWebResearchTool('search_web')).toBe(true)
    expect(isWebResearchTool('read_webpage')).toBe(true)
    expect(isWebResearchTool('run_python')).toBe(false)
    expect(safeSourceUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(safeSourceUrl('javascript:alert(1)')).toBe('')
    expect(safeSourceUrl('https://user:pass@example.com')).toBe('')
  })

  it('deduplicates and sanitizes sources from wrapped payloads', () => {
    const parsed = webResearchResult({
      ok: true,
      result: {
        data: {
          query: 'taro scroll',
          results: [
            { url: 'https://example.com/1', title: 'Doc 1', snippet: 'Snippet 1' },
            { url: 'https://example.com/1', title: 'Duplicate', snippet: 'Dup' },
            { url: 'javascript:void(0)', title: 'Bad' },
          ],
        },
      },
    })
    expect(parsed.failed).toBe(false)
    expect(parsed.query).toBe('taro scroll')
    expect(parsed.sources).toHaveLength(1)
    expect(parsed.sources[0]).toMatchObject({
      url: 'https://example.com/1',
      hostname: 'example.com',
      title: 'Doc 1',
    })
  })
})
