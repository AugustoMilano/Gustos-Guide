import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { NATIVE_SCHEME } from './native.ts'

const HANDLED_KEY = 'gusto.native.handled'

let sheetOpen = false

/** getLaunchUrl() returns the last URL the app was opened with, not only a cold launch, so open each URL once. */
function firstTime(raw: string): boolean {
  try {
    if (sessionStorage.getItem(HANDLED_KEY) === raw) return false
    sessionStorage.setItem(HANDLED_KEY, raw)
    return true
  } catch {
    return false
  }
}

/**
 * gustosguide://auth/callback?code=… comes back from a magic link or an OAuth sign-in. The app
 * reloads at its own root with the same query and hash, and settleAuthUrl() finishes the sign-in
 * there with the PKCE verifier this app saved. A code can be exchanged only once.
 * gustosguide://open#/seattle opens a guide route.
 */
function openNativeUrl(raw: string, fromLaunch: boolean): void {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return
  }
  if (url.protocol !== NATIVE_SCHEME) return
  const auth = url.host === 'auth' && url.pathname.startsWith('/callback')
  const fresh = firstTime(raw)
  if ((auth || fromLaunch) && !fresh) return
  if (sheetOpen) {
    sheetOpen = false
    void Browser.close().catch(() => undefined)
  }
  if (auth) {
    window.location.replace(`/${url.search}${url.hash}`)
    return
  }
  if (url.hash.startsWith('#/') && !url.hash.includes('://')) window.location.hash = url.hash
}

export function watchNativeLinks(): void {
  void App.addListener('appUrlOpen', (event) => openNativeUrl(event.url, false))
  void Browser.addListener('browserFinished', () => {
    sheetOpen = false
  })
  void App.getLaunchUrl().then((launch) => {
    if (launch?.url) openNativeUrl(launch.url, true)
  })
}

/** OAuth opens in an in-app Safari sheet; the provider returns to gustosguide:// and the sheet closes. */
export async function openAuthPage(url: string): Promise<void> {
  await Browser.open({ url, presentationStyle: 'popover' })
  sheetOpen = true
}
