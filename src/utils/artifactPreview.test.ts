import { describe, expect, it, vi } from 'vitest'

const navigateTo = vi.hoisted(() => vi.fn())
vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo,
  },
}))

import {
  detectArtifactKind,
  formatJsonContent,
  getActiveArtifactPreview,
  hasSvgAnimation,
  openArtifactPreview,
  parseCsvTable,
  sanitizeHtmlForRichText,
  svgToDataUri,
} from './artifactPreview'

describe('artifactPreview utilities', () => {
  it('converts UTF-8 SVG markup to a valid data URI and injects xmlns when missing', () => {
    const uri = svgToDataUri('<svg viewBox="0 0 100 100"><text>你好世界</text></svg>')
    expect(uri.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const decoded = Buffer.from(uri.replace('data:image/svg+xml;base64,', ''), 'base64').toString(
      'utf8',
    )
    expect(decoded).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(decoded).toContain('你好世界')
  })

  it('detects animated vs static SVGs', () => {
    expect(hasSvgAnimation('<svg><circle><animate attributeName="r" /></circle></svg>')).toBe(true)
    expect(hasSvgAnimation('<svg><style>@keyframes spin {}</style></svg>')).toBe(true)
    expect(hasSvgAnimation('<svg><rect width="10" height="10" /></svg>')).toBe(false)
  })

  it('parses CSV with quoted commas cleanly', () => {
    const table = parseCsvTable('Name,Note\n"Alice, A","Hello"\nBob,"World"')
    expect(table.headers).toEqual(['Name', 'Note'])
    expect(table.rows).toEqual([
      ['Alice, A', 'Hello'],
      ['Bob', 'World'],
    ])
    expect(table.truncated).toBe(false)
  })

  it('sanitizes HTML for RichText by stripping scripts, styles, and event handlers', () => {
    const html =
      '<html><head><style>body{color:red}</style></head><body><h1 onclick="alert(1)">Hi</h1><script>evil()</script><a href="javascript:void(0)">x</a></body></html>'
    const clean = sanitizeHtmlForRichText(html)
    expect(clean).toContain('<h1')
    expect(clean).toContain('Hi')
    expect(clean).not.toContain('alert(1)')
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('color:red')
    expect(clean).not.toContain('javascript:')
  })

  it('detects artifact kinds accurately and formats JSON', () => {
    expect(detectArtifactKind({ path: 'chart.svg', content: '<svg></svg>' })).toBe('svg')
    expect(detectArtifactKind({ path: 'page.html', content: '<h1>hi</h1>' })).toBe('html')
    expect(detectArtifactKind({ path: 'data.csv', content: 'a,b\n1,2' })).toBe('csv')
    expect(detectArtifactKind({ path: 'doc.md', content: '# Title' })).toBe('markdown')
    expect(detectArtifactKind({ path: 'app.ts', content: 'const x = 1' })).toBe('code')
    expect(detectArtifactKind({ path: 'report.pdf', content: '', url: 'https://a.test/r.pdf' })).toBe(
      'document',
    )
    expect(formatJsonContent('{"a":1}')).toBe('{\n  "a": 1\n}')
  })

  it('stores active artifact and navigates to the dedicated preview page', async () => {
    navigateTo.mockResolvedValueOnce(undefined)
    const artifact = {
      name: 'Demo SVG',
      files: [{ path: 'demo.svg', content: '<svg></svg>' }],
    }
    await openArtifactPreview(artifact, 0)
    expect(getActiveArtifactPreview()).toEqual({ artifact, initialIndex: 0 })
    expect(navigateTo).toHaveBeenCalledWith({ url: '/pages/artifact-preview/index' })
  })
})
