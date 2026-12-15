import { cougArea, installCougEggs } from './coug.ts'

/** Colors the iOS status bar to match the sticky header. Cream follows the active scheme; navy and Pullman crimson stay brand colors. */
export const STATUS_NAVY = '#141F4D'
export const STATUS_CREAM = '#FFFAF3'
/** Header and status bar when the system scheme is dark and the bar is not on the navy hero. Matches --color-card. */
export const STATUS_CREAM_DARK = '#1E1B18'
/** Pullman, WA wears crimson instead of navy (Coug game days). */
export const STATUS_CRIMSON = '#981E32'

export function prefersDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function themeScheme(media: string | null): 'light' | 'dark' | 'active' {
  if (!media) return 'active'
  if (media.includes('dark')) return 'dark'
  if (media.includes('light')) return 'light'
  return 'active'
}

/** Light and dark theme-color for a header tone. The painted bar uses the active one. */
export function statusPair(tone: StatusBarTone): { light: string; dark: string } {
  if (tone === 'navy' && syncArea() === 'pullman') return { light: STATUS_CRIMSON, dark: STATUS_CRIMSON }
  if (tone === 'navy') return { light: STATUS_NAVY, dark: STATUS_NAVY }
  return { light: STATUS_CREAM, dark: STATUS_CREAM_DARK }
}

export function statusColor(tone: StatusBarTone) {
  const pair = statusPair(tone)
  return prefersDark() ? pair.dark : pair.light
}

function metaColor(node: Element, tone: StatusBarTone) {
  const pair = statusPair(tone)
  const scheme = themeScheme(node.getAttribute('media'))
  if (scheme === 'dark') return pair.dark
  if (scheme === 'light') return pair.light
  return prefersDark() ? pair.dark : pair.light
}

/** Marks the open area on <html> so region themes can scope their CSS. */
export function syncArea(): string {
  if (typeof document === 'undefined') return ''
  const m = (window.location.hash.replace(/^#/, '') || '/').match(/^\/([a-z]+)(?=\/|$)/)
  const area = m ? m[1] : ''
  const root = document.documentElement
  if (root.dataset.area !== area) {
    root.dataset.area = area
    cougArea(area)
  }
  return area
}

export type StatusBarTone = 'navy' | 'cream'

function sameColor(value: string, hex: string) {
  const parsed = toHex(value)
  return parsed === hex.toUpperCase()
}

/** iPad Safari keeps a tint until the sampled node is replaced, same as theme-color. */
function paintTopChrome(color: string) {
  const node = document.getElementById('top-chrome')
  if (!(node instanceof HTMLElement)) return
  if (node.dataset.color === color && sameColor(node.style.backgroundColor, color)) return
  const next = node.cloneNode(false) as HTMLElement
  next.dataset.color = color
  next.style.backgroundColor = color
  node.replaceWith(next)
}

export function setStatusBar(tone: StatusBarTone) {
  if (typeof document === 'undefined') return
  const color = statusColor(tone)
  const root = document.documentElement
  const bar = document.querySelector('.site-header')
  const metas = document.querySelectorAll('meta[name="theme-color"]')
  const chrome = document.getElementById('top-chrome')
  const barColored = bar instanceof HTMLElement && sameColor(bar.style.backgroundColor, color)
  const bodyColored = document.body ? sameColor(document.body.style.backgroundColor, color) : false
  const chromeColored = chrome instanceof HTMLElement && chrome.dataset.color === color
  let synced = root.dataset.status === tone && root.style.getPropertyValue('--status-bar') === color && barColored && bodyColored && chromeColored
  for (const node of metas) {
    if (node.getAttribute('content')?.toUpperCase() !== metaColor(node, tone).toUpperCase()) synced = false
  }
  if (synced) return
  root.dataset.status = tone
  root.style.setProperty('--status-bar', color)
  root.style.backgroundColor = color
  if (document.body) document.body.style.backgroundColor = color
  paintTopChrome(color)
  if (bar instanceof HTMLElement) {
    bar.style.backgroundColor = color
    bar.style.backdropFilter = 'none'
    bar.style.setProperty('-webkit-backdrop-filter', 'none')
  }
  for (const node of metas) node.setAttribute('content', metaColor(node, tone))
}

function toHex(color: string): string | null {
  const m = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?\s*\)/i)
  if (!m) return /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null
  if (m[4] !== undefined && parseFloat(m[4]) === 0) return null
  return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
}

let lastThemeColor = ''

/** Sets theme-color, and the html background to the header's computed background. */
export function syncThemeColor() {
  if (typeof document === 'undefined') return
  const bar = document.querySelector('.site-header')
  if (!(bar instanceof HTMLElement)) return
  const color = toHex(getComputedStyle(bar).backgroundColor)
  if (!color) return
  // iPhone extends a fixed header's color into the status bar. iPad Safari does not: it tints
  // from the body background and from a fixed element on the top edge. #root keeps the page paper.
  const root = document.documentElement
  if (!sameColor(root.style.backgroundColor, color)) root.style.backgroundColor = color
  if (document.body && !sameColor(document.body.style.backgroundColor, color)) document.body.style.backgroundColor = color
  paintTopChrome(color)
  const tone: StatusBarTone = root.dataset.status === 'navy' ? 'navy' : 'cream'
  const fresh = color === lastThemeColor
  lastThemeColor = color
  for (const node of document.querySelectorAll('meta[name="theme-color"]')) {
    const nextColor = metaColor(node, tone)
    if (fresh && node instanceof HTMLMetaElement && node.dataset.synced === '1' && node.content.toUpperCase() === nextColor.toUpperCase()) continue
    // Safari can ignore attribute edits on a live theme-color tag; re-insert a fresh node.
    const next = node.cloneNode() as HTMLMetaElement
    next.setAttribute('content', nextColor)
    next.dataset.synced = '1'
    node.replaceWith(next)
  }
}

let watching = false
/** Re-syncs theme-color on header class/style changes, scroll, resize, and hash routes. */
export function watchThemeColor() {
  if (watching || typeof window === 'undefined') return
  watching = true
  installCougEggs()
  let frame = 0
  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      syncArea()
      syncThemeColor()
    })
  }
  const bar = document.querySelector('.site-header')
  if (bar) new MutationObserver(schedule).observe(bar, { attributes: true, attributeFilter: ['class', 'style'] })
  for (const type of ['scroll', 'resize', 'hashchange', 'popstate', 'pageshow']) {
    window.addEventListener(type, schedule, { passive: true })
  }
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', () => {
    const tone: StatusBarTone = document.documentElement.dataset.status === 'navy' ? 'navy' : 'cream'
    setStatusBar(tone)
    schedule()
  })
  schedule()
}
