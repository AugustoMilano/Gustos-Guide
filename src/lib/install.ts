import { useSyncExternalStore } from 'react'
import { isNativeApp } from './native.ts'

/** Chrome's install event (Android, desktop Chrome and Edge). Not in the DOM typings yet. */
export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** 'prompt': one-tap install is ready. 'ios': show the Share-sheet steps. null: nothing to offer. */
export type InstallKind = 'prompt' | 'ios' | null

let deferred: InstallPromptEvent | null = null
let installed = false
let started = false
const listeners = new Set<() => void>()

function emit() {
  for (const notify of listeners) notify()
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    isNativeApp() ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  )
}

/** iPhone, iPod and iPad (iPadOS reports a Mac, so touch points tell them apart). */
export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/**
 * Listen from the very first script tick: Chrome can fire beforeinstallprompt before React mounts,
 * and a missed event is gone until the next page load.
 */
export function startInstallWatch() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferred = event as InstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', emit)
}

export function installKind(): InstallKind {
  if (installed || isStandalone()) return null
  if (deferred) return 'prompt'
  if (isIos()) return 'ios'
  return null
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

export function useInstallKind(): InstallKind {
  return useSyncExternalStore(subscribe, installKind, () => null)
}

/** Shows the browser's own install dialog. The event can be used once. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred
  if (!event) return 'unavailable'
  deferred = null
  emit()
  await event.prompt()
  const { outcome } = await event.userChoice
  if (outcome === 'accepted') installed = true
  emit()
  return outcome
}

/** The picker's small prompt: shown in one session only, and never again once dismissed or used. */
const HINT = 'gusto.install-hint'
const HINT_SESSION = 'gusto.install-hint-now'

export function hintAllowed(): boolean {
  try {
    const stored = localStorage.getItem(HINT)
    if (stored === 'hide') return false
    if (stored === 'shown') return sessionStorage.getItem(HINT_SESSION) === '1'
    return true
  } catch {
    return false
  }
}

export function markHintShown() {
  try {
    if (localStorage.getItem(HINT) === 'hide') return
    localStorage.setItem(HINT, 'shown')
    sessionStorage.setItem(HINT_SESSION, '1')
  } catch {
    // Storage blocked: the prompt simply shows again next time.
  }
}

export function hideHint() {
  try {
    localStorage.setItem(HINT, 'hide')
  } catch {
    // Nothing stored.
  }
}
