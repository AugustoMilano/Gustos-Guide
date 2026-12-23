import { isNativeApp } from './native.ts'

export type ShareLinkResult = 'shared' | 'copied' | 'aborted' | 'failed'

function aborted(reason: unknown): boolean {
  if (reason instanceof DOMException && reason.name === 'AbortError') return true
  if (reason && typeof reason === 'object' && 'message' in reason) {
    return /cancel|abort/i.test(String((reason as { message: unknown }).message))
  }
  return false
}

/**
 * Native iOS share sheet when running in the Capacitor app, then the Web Share API,
 * then a clipboard copy. When `navigator.share` is missing, this copies the URL,
 * which is the path the night-plan Playwright test covers.
 */
export async function shareLink(title: string, url: string): Promise<ShareLinkResult> {
  if (isNativeApp()) {
    try {
      const { Share } = await import('@capacitor/share')
      await Share.share({ title, url })
      return 'shared'
    } catch (reason) {
      if (aborted(reason)) return 'aborted'
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url })
      return 'shared'
    } catch (reason) {
      if (aborted(reason)) return 'aborted'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'failed'
  }
}
