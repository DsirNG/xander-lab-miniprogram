import type { AgentAttachment } from '@/api/agent'

export type ComposerAttachmentItem = AgentAttachment & {
  clientId?: string
  status?: 'uploading' | 'done' | 'error'
  tempPath?: string
}

export function attachmentItemKey(attachment: ComposerAttachmentItem): string {
  return attachment.clientId || (attachment.id != null ? String(attachment.id) : attachment.url)
}

/**
 * Merges a server upload response into a pending composer placeholder while
 * preserving the server-assigned numeric `id` required by `/messages/stream`.
 */
export function mergeUploadedAttachment(
  items: ComposerAttachmentItem[],
  clientId: string,
  uploaded: AgentAttachment,
): ComposerAttachmentItem[] {
  return items.map(item =>
    item.clientId === clientId
      ? {
          ...item,
          id: uploaded.id,
          ...(uploaded.mediaAssetId != null ? { mediaAssetId: uploaded.mediaAssetId } : {}),
          url: uploaded.url,
          name: uploaded.name || item.name,
          contentType: uploaded.contentType || item.contentType,
          size: uploaded.size || item.size,
          status: 'done',
        }
      : item,
  )
}

/**
 * Converts composer attachment items into request payloads by stripping local
 * UI fields (`clientId`, `status`, `tempPath`) while keeping the server `id`.
 */
export function toSendableAttachments(items: ComposerAttachmentItem[]): AgentAttachment[] {
  return items
    .filter(item => item.status !== 'uploading' && item.status !== 'error')
    .map(({ clientId: _clientId, status: _status, tempPath: _tempPath, ...attachment }) => attachment)
}
