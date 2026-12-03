import { useEffect, useState, useSyncExternalStore } from 'react'
import { Modal } from './Modal.tsx'
import { hideHint, hintAllowed, markHintShown, promptInstall, useInstallKind } from '../lib/install.ts'

function ShareGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg className="a2h-glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function AddGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg className="a2h-glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8v8M8 12h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function HomeIconGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg className="a2h-glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="5" y="2.5" width="14" height="19" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8v6M9 11h6M10 18.5h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

let sheetOpen = false
const sheetListeners = new Set<() => void>()
function setSheet(next: boolean) {
  sheetOpen = next
  for (const notify of sheetListeners) notify()
}
/** Opens the iPhone steps from anywhere (the Menu closes itself first, so the sheet lives in App). */
export function openInstallSteps() {
  setSheet(true)
}

/** Mounted once in App, outside the header and menu, so it is never clipped or unmounted with them. */
export function InstallSheetHost() {
  const open = useSyncExternalStore(
    (notify) => {
      sheetListeners.add(notify)
      return () => {
        sheetListeners.delete(notify)
      }
    },
    () => sheetOpen,
    () => false,
  )
  return open ? <IosInstallSheet onClose={() => setSheet(false)} /> : null
}

/** iPhone and iPad: Safari has no install API, so walk through the Share sheet in three short steps. */
export function IosInstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} label="Add to Home Screen" className="a2h-sheet">
      <div className="p-5">
        <div className="a2h-app">
          <img src="./apple-touch-icon.png" alt="" width={56} height={56} />
          <div>
            <h2 className="font-serif text-3xl italic leading-none">Add to Home Screen</h2>
            <p className="mt-1 text-sm">Open Gusto&rsquo;s Guide like an app, full screen, one tap away.</p>
          </div>
        </div>
        <ol className="a2h-steps">
          <li>
            <span className="a2h-step-no" aria-hidden="true">1</span>
            <span>
              Tap <strong>Share</strong> <span className="a2h-chip"><ShareGlyph /></span> in Safari&rsquo;s toolbar (bottom of the screen, or top right on iPad).
            </span>
          </li>
          <li>
            <span className="a2h-step-no" aria-hidden="true">2</span>
            <span>
              Scroll down and tap <strong>Add to Home Screen</strong> <span className="a2h-chip"><AddGlyph /></span>
            </span>
          </li>
          <li>
            <span className="a2h-step-no" aria-hidden="true">3</span>
            <span>
              Tap <strong>Add</strong>. Gusto&rsquo;s Guide lands on your home screen.
            </span>
          </li>
        </ol>
        <button type="button" className="btn btn-coral mt-5 w-full" onClick={onClose}>Got it</button>
      </div>
    </Modal>
  )
}

/**
 * One button for every place that offers install (Menu, Me). Chrome and Edge get the real one-tap
 * install dialog; iPhone and iPad get the Share-sheet steps. Hidden once the site runs installed, and
 * in browsers that offer neither.
 */
export function AddToHomeButton({ className = '', onPick }: { className?: string; onPick?: () => void }) {
  const kind = useInstallKind()
  if (!kind) return null
  return (
    <button
      type="button"
      className={`a2h-btn ${className}`}
      data-install={kind}
      onClick={() => {
        onPick?.()
        if (kind === 'prompt') void promptInstall()
        else openInstallSteps()
      }}
    >
      <HomeIconGlyph />
      <span>Add to Home Screen</span>
    </button>
  )
}

/** The city picker's small prompt. One session only; × or using it hides it for good. */
export function InstallNudge() {
  const kind = useInstallKind()
  const [allowed, setAllowed] = useState(() => typeof window !== 'undefined' && hintAllowed())
  const show = allowed && kind != null

  useEffect(() => {
    if (show) markHintShown()
  }, [show])

  if (!show) return null
  const done = () => {
    hideHint()
    setAllowed(false)
  }
  return (
    <>
      {show ? (
        <div className="a2h-nudge" role="region" aria-label="Add to Home Screen">
          <img src="./icon-192.png" alt="" width={40} height={40} />
          <p>
            <strong>Keep Gusto&rsquo;s Guide on your home screen</strong>
            <small>Opens full screen, like an app.</small>
          </p>
          <button
            type="button"
            className="btn text-sm a2h-nudge-add"
            onClick={() => {
              if (kind === 'prompt') {
                void promptInstall().finally(done)
                return
              }
              openInstallSteps()
              done()
            }}
          >
            Add
          </button>
          <button type="button" className="a2h-nudge-close" aria-label="Not now" onClick={done}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ) : null}
    </>
  )
}
