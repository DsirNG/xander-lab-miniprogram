import { describe, expect, it, vi } from 'vitest'

vi.mock('@/api/http', () => ({ API_ORIGIN: 'https://api.example.com' }))

import {
  extractMarkdownImages,
  normalizeMediaUrl,
  resolveArticleMedia,
  splitMarkdownBlocks,
  stripImagesFromMarkdown,
} from './postMedia'

const ORIGIN = 'https://api.example.com'

describe('postMedia', () => {
  it('normalizes relative and protocol-relative media URLs', () => {
    expect(normalizeMediaUrl('/uploads/a.png', ORIGIN)).toBe('https://api.example.com/uploads/a.png')
    expect(normalizeMediaUrl('uploads/a.png', ORIGIN)).toBe('https://api.example.com/uploads/a.png')
    expect(normalizeMediaUrl('//cdn.example.com/a.png', ORIGIN)).toBe('https://cdn.example.com/a.png')
    expect(normalizeMediaUrl('https://cdn.example.com/a.png', ORIGIN)).toBe(
      'https://cdn.example.com/a.png',
    )
  })

  it('extracts deduplicated Markdown and HTML images', () => {
    const md = [
      'Intro text',
      '![one](/img/1.jpg)',
      '<img src="https://api.example.com/img/1.jpg" />',
      '![two](https://cdn.example.com/2.png "caption")',
    ].join('\n')
    expect(extractMarkdownImages(md, ORIGIN)).toEqual([
      'https://api.example.com/img/1.jpg',
      'https://cdn.example.com/2.png',
    ])
  })

  it('detects image_text from explicit postType (picture/image_text), images array, taxonomy, or short multi-image post', () => {
    const picturePost = resolveArticleMedia(
      {
        postType: 'picture',
        images: ['/a.jpg', '/b.jpg'],
        coverImage: null,
        content: null,
        category: 'life',
        categoryName: '随笔',
        tags: [],
      },
      ORIGIN,
    )
    expect(picturePost.kind).toBe('image_text')
    expect(picturePost.images).toEqual([
      'https://api.example.com/a.jpg',
      'https://api.example.com/b.jpg',
    ])

    const explicit = resolveArticleMedia(
      {
        postType: 'image_text',
        images: ['/a.jpg', '/b.jpg'],
        coverImage: null,
        content: 'Short caption',
        category: 'life',
        categoryName: '随笔',
        tags: [],
      },
      ORIGIN,
    )
    expect(explicit.kind).toBe('image_text')
    expect(explicit.images).toEqual(['https://api.example.com/a.jpg', 'https://api.example.com/b.jpg'])

    const taxonomy = resolveArticleMedia(
      {
        coverImage: '/cover.jpg',
        content: '今日光影记录',
        category: 'gallery',
        categoryName: '图文',
        tags: [],
      },
      ORIGIN,
    )
    expect(taxonomy.kind).toBe('image_text')
    expect(taxonomy.coverImage).toBe('https://api.example.com/cover.jpg')

    const longArticle = resolveArticleMedia(
      {
        coverImage: '/cover.jpg',
        content: `${'这是一段较长的技术文章正文。'.repeat(60)}\n![图1](/1.png)\n![图2](/2.png)`,
        category: 'tech',
        categoryName: '技术',
        tags: ['React'],
      },
      ORIGIN,
    )
    expect(longArticle.kind).toBe('article')
    expect(longArticle.images).toHaveLength(3)
  })

  it('strips gallery images from markdown body cleanly', () => {
    const body = '第一段\n\n![one](/1.jpg)\n\n第二段\n![keep](/keep.jpg)'
    expect(stripImagesFromMarkdown(body, ['https://api.example.com/1.jpg'], ORIGIN)).toBe(
      '第一段\n\n第二段\n![keep](/keep.jpg)',
    )
  })

  it('splits standalone markdown images into native image blocks while preserving code fences', () => {
    const md = [
      '# 标题',
      '![封面](/a.png)',
      '正文段落',
      '```md',
      '![代码内不拆分](/code.png)',
      '```',
      '![尾图](https://cdn.example.com/b.png)',
    ].join('\n')

    expect(splitMarkdownBlocks(md, ORIGIN)).toEqual([
      { type: 'markdown', content: '# 标题' },
      { type: 'image', url: 'https://api.example.com/a.png', alt: '封面' },
      { type: 'markdown', content: '正文段落\n```md\n![代码内不拆分](/code.png)\n```' },
      { type: 'image', url: 'https://cdn.example.com/b.png', alt: '尾图' },
    ])
  })
})
