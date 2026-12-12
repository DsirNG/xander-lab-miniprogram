import { describe, expect, it } from 'vitest'
import {
  attachmentItemKey,
  mergeUploadedAttachment,
  toSendableAttachments,
  type ComposerAttachmentItem,
} from './attachments'

describe('chat attachment helpers', () => {
  it('preserves server attachment id when merging upload response and building send payload', () => {
    const placeholder: ComposerAttachmentItem = {
      clientId: 'upload-1',
      url: 'wxfile://tmp/photo.png',
      tempPath: 'wxfile://tmp/photo.png',
      name: 'photo.png',
      contentType: 'image/png',
      size: 1024,
      status: 'uploading',
    }

    const merged = mergeUploadedAttachment([placeholder], 'upload-1', {
      id: 42,
      mediaAssetId: 9,
      url: 'https://cdn.example.com/photo.png',
      name: 'photo.png',
      contentType: 'image/png',
      size: 1024,
    })

    expect(merged[0]).toMatchObject({
      clientId: 'upload-1',
      id: 42,
      mediaAssetId: 9,
      url: 'https://cdn.example.com/photo.png',
      status: 'done',
    })
    expect(attachmentItemKey(merged[0])).toBe('upload-1')

    const payload = toSendableAttachments(merged)
    expect(payload).toEqual([
      {
        id: 42,
        mediaAssetId: 9,
        url: 'https://cdn.example.com/photo.png',
        name: 'photo.png',
        contentType: 'image/png',
        size: 1024,
      },
    ])
  })

  it('skips uploading and failed items and falls back to server id or url for item keys', () => {
    const items: ComposerAttachmentItem[] = [
      { id: 7, url: 'https://cdn.example.com/a.pdf', name: 'a.pdf', contentType: 'application/pdf', size: 100 },
      { clientId: 'upload-2', url: 'wxfile://tmp/b.png', name: 'b.png', contentType: 'image/png', size: 50, status: 'uploading' },
      { clientId: 'upload-3', url: 'wxfile://tmp/c.png', name: 'c.png', contentType: 'image/png', size: 50, status: 'error' },
    ]
    expect(attachmentItemKey(items[0])).toBe('7')
    expect(toSendableAttachments(items)).toEqual([
      { id: 7, url: 'https://cdn.example.com/a.pdf', name: 'a.pdf', contentType: 'application/pdf', size: 100 },
    ])
  })
})
