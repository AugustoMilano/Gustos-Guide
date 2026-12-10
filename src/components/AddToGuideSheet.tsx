import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from './Modal.tsx'
import { SignInSheet } from './SignInSheet.tsx'
import { cityPath } from '../lib/city.ts'
import { useApp } from '../state/AppState.tsx'

/** Add one place to one of your guides, from the map. Same guides and storage as My guides. */
export function AddToGuideSheet({ placeId, placeName, onClose }: { placeId: string; placeName: string; onClose: () => void }) {
  const app = useApp()
  const [signIn, setSignIn] = useState(false)
  const [title, setTitle] = useState('')
  const pending = useRef<string | null>(null)
  const mine = app.user ? app.guides.filter((guide) => !guide.demo && (!guide.ownerId || guide.ownerId === app.user?.id || guide.collaboratorIds.includes(app.user?.id ?? ''))) : []

  // createGuide does not hand back the new guide; add the place once it shows up.
  useEffect(() => {
    const wanted = pending.current
    if (!wanted) return
    const made = app.guides.find((guide) => guide.title === wanted && !guide.placeIds.includes(placeId))
    if (made) {
      pending.current = null
      app.addToGuide(made.id, placeId)
    }
  }, [app, app.guides, placeId])

  if (signIn) return <SignInSheet open onClose={() => setSignIn(false)} reason="Sign in to keep your own guides." />

  return (
    <Modal onClose={onClose} label={`Add ${placeName} to a guide`} className="a2g-sheet">
      <div className="p-5">
        <p className="text-xs font-bold tracking-[0.16em] uppercase">Add to a guide</p>
        <h2 className="mt-1 font-serif text-3xl italic leading-tight">{placeName}</h2>
        {!app.user ? (
          <>
            <p className="mt-3 text-sm">Guides live on your account, so they follow you to any device.</p>
            <button type="button" className="btn btn-coral mt-4 w-full" onClick={() => setSignIn(true)}>Sign in to add</button>
          </>
        ) : (
          <>
            {mine.length ? (
              <ul className="a2g-list mt-4">
                {mine.map((guide) => {
                  const on = guide.placeIds.includes(placeId)
                  return (
                    <li key={guide.id}>
                      <button
                        type="button"
                        className="a2g-row"
                        aria-pressed={on}
                        onClick={() => (on ? app.removeFromGuide(guide.id, placeId) : app.addToGuide(guide.id, placeId))}
                      >
                        <span className="min-w-0 flex-1 truncate text-left font-bold">{guide.title}</span>
                        <span className="a2g-count text-sm">{guide.placeIds.length} {guide.placeIds.length === 1 ? 'place' : 'places'}</span>
                        <span className="a2g-mark" aria-hidden="true">{on ? '✓' : '+'}</span>
                        <span className="sr-only">{on ? 'Added. Tap to remove.' : 'Add'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm">No guides yet. Start one below.</p>
            )}
            <form
              className="a2g-new mt-4"
              onSubmit={(event) => {
                event.preventDefault()
                const name = title.trim()
                if (!name) return
                pending.current = name
                app.createGuide(name)
                setTitle('')
              }}
            >
              <label className="field">
                <span>New guide</span>
                <input value={title} maxLength={80} placeholder="Date night, Out-of-towners…" onChange={(event) => setTitle(event.target.value)} />
              </label>
              <button type="submit" className="btn mt-2" disabled={!title.trim()}>Create and add</button>
            </form>
            <div className="mt-4 flex items-center justify-between gap-3">
              <Link className="text-sm font-bold underline" to={cityPath('/my')} onClick={onClose}>My guides</Link>
              <button type="button" className="btn btn-coral" onClick={onClose}>Done</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
