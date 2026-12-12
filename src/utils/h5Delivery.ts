import Taro from '@tarojs/taro'

/** True in the browser / Capacitor WebView build, where WeChat file APIs do not exist. */
export const isH5 = () => process.env.TARO_ENV === 'h5'

/**
 * Hands a remote file to the system. In a browser this opens a tab; inside the
 * Capacitor WebView the external URL is routed to the system browser/download
 * manager, which is the only no-plugin path for opening PDFs, decks and docs.
 */
export function openRemoteFile(url: string): void {
  if (typeof window === 'undefined') throw new Error('unsupported')
  const opened = window.open(url, '_blank', 'noopener,noreferrer')
  if (!opened) window.location.assign(url)
}

/** Text has no hosted URL: use the system share sheet when present, else the clipboard. */
export async function shareText(text: string): Promise<void> {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ text })
      return
    } catch (error) {
      // A dismissed sheet is not a failure; anything else falls back to copying.
      if ((error as { name?: string })?.name === 'AbortError') return
    }
  }
  await Taro.setClipboardData({ data: text })
}
