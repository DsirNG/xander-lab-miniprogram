import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  download: vi.fn(),
  open: vi.fn(),
  share: vi.fn(),
  session: 1,
}))
vi.mock('./http', () => ({ request: mocks.request }))
vi.mock('@/utils/privateCache', () => ({ getSessionVersion: () => mocks.session }))
vi.mock('@/i18n', () => ({ t: (key: string) => key }))
vi.mock('@tarojs/taro', () => ({
  default: {
    downloadFile: mocks.download,
    openDocument: mocks.open,
    shareFileMessage: mocks.share,
  },
}))
import {
  openPresentation,
  presentationApi,
  presentationId,
  presentationResult,
} from './presentation'
const id = 'a'.repeat(32),
  deck = {
    id,
    status: 'completed',
    deck: { title: 'Product', slides: [{}] },
    files: { pptx: { url: 'https://files.example.com/fresh.pptx' } },
  }
beforeEach(() => {
  vi.clearAllMocks()
  mocks.session = 1
  mocks.request.mockResolvedValue(deck)
  mocks.download.mockResolvedValue({ statusCode: 200, tempFilePath: '/tmp/presentation.pptx' })
})
it('accepts UUID forms but rejects arbitrary identifiers', () => {
  expect(presentationId('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')).toBe(id)
  expect(presentationId('../abc')).toBeNull()
  expect(presentationResult({ result: { data: deck } })?.id).toBe(id)
})
it('refreshes signed download URL and opens a real PPTX', async () => {
  await openPresentation(id)
  expect(mocks.request).toHaveBeenCalledWith(`/api/agent/presentations/${id}`)
  expect(mocks.download).toHaveBeenCalledWith({ url: deck.files.pptx.url })
  expect(mocks.open).toHaveBeenCalledWith({
    filePath: '/tmp/presentation.pptx',
    fileType: 'pptx',
    showMenu: true,
  })
})
it('shares the downloaded file rather than an expiring link', async () => {
  await openPresentation(id, true)
  expect(mocks.share).toHaveBeenCalledWith({
    filePath: '/tmp/presentation.pptx',
    fileName: 'Product.pptx',
  })
})
it('never downloads while generation is incomplete', async () => {
  mocks.request.mockResolvedValue({ ...deck, status: 'uploading' })
  await expect(openPresentation(id)).rejects.toThrow()
  expect(mocks.download).not.toHaveBeenCalled()
})
it('never opens a file after account logout', async () => {
  mocks.download.mockImplementation(async () => {
    mocks.session++
    return { statusCode: 200, tempFilePath: '/tmp/p.pptx' }
  })
  await expect(openPresentation(id)).rejects.toThrow()
  expect(mocks.open).not.toHaveBeenCalled()
})
it('sends the concurrency version and idempotency key when revising', async () => {
  await presentationApi.action(id, 'revise', {
    expectedVersion: 4,
    slideIndex: 0,
    slide: { title: 'Edited' },
  })
  expect(mocks.request).toHaveBeenCalledWith(
    `/api/agent/presentations/${id}/revise`,
    expect.objectContaining({
      method: 'POST',
      data: expect.objectContaining({
        expectedVersion: 4,
        slideIndex: 0,
        requestId: expect.any(String),
      }),
    }),
  )
})
