import { expect, it, vi } from 'vitest'

const { request } = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('./http', () => ({ request }))

import { LIBRARY_PAGE_SIZE, libraryApi } from './library'

it('requests paginated blog media images instead of scope=all', async () => {
  request.mockResolvedValueOnce({
    records: [{ id: 2, url: 'https://cdn.example/2.png', originalName: '2.png' }],
    total: 30,
    current: 2,
    pages: 2,
    size: 24,
    hasMore: false,
  })
  const page = await libraryApi.images(2)
  expect(request).toHaveBeenCalledWith(`/api/blog/media/images?page=2&size=${LIBRARY_PAGE_SIZE}`)
  expect(page).toEqual({
    records: [{ id: 2, url: 'https://cdn.example/2.png', originalName: '2.png' }],
    total: 30,
    current: 2,
    pages: 2,
    size: 24,
    hasMore: false,
  })
})

it('normalizes legacy array responses gracefully during rolling deploys', async () => {
  request.mockResolvedValueOnce([
    { id: 1, url: 'https://cdn.example/1.png', originalName: '1.png' },
  ])
  const page = await libraryApi.images(1, 12)
  expect(request).toHaveBeenCalledWith('/api/blog/media/images?page=1&size=12')
  expect(page).toEqual({
    records: [{ id: 1, url: 'https://cdn.example/1.png', originalName: '1.png' }],
    total: 1,
    current: 1,
    pages: 1,
    size: 12,
    hasMore: false,
  })
})
