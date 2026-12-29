import { useMemo, useState } from 'react'
import { AreaKicker } from '../components/AreaKicker.tsx'
import { NewPlaceRow } from '../components/NewPlaceRow.tsx'
import { areaName, areaPhrase, cityOgCard } from '../lib/city.ts'
import { todayIso } from '../lib/close-date.ts'
import { usePageMeta } from '../lib/meta.ts'
import { dayLabel, newHeading, newNote, newThisWeek } from '../lib/new-this-week.ts'
import { useCityCatalog } from '../lib/use-city.ts'
import { useApp } from '../state/AppState.tsx'

const STEP = 20

export function NewThisWeekPage() {
  const { city, places, ready, failed } = useCityCatalog()
  const { gustoScore } = useApp()
  const [shown, setShown] = useState<Record<string, number>>({})
  const today = todayIso()
  const list = useMemo(() => newThisWeek(places, today, gustoScore), [places, today, gustoScore])
  const heading = newHeading(list.mode)
  usePageMeta(`${heading} in ${areaName(city)} · Gusto's Guide`, `Places recently added to the ${areaName(city)} guide.`, `./og/cities/${cityOgCard(city)}.png`)
  const count = shown[city] ?? STEP
  const visible = list.places.slice(0, count)

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-24 pb-16 outline-none">
      <AreaKicker />
      <h1 className="mt-2 font-serif text-5xl italic">{heading}</h1>
      {failed ? <p className="mt-4">The guide list didn't load. <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button></p> : null}
      {!ready && !failed ? (
        <div className="mt-6 grid gap-2" aria-hidden="true">
          <div className="skeleton home-pending" />
          <div className="skeleton home-pending" />
          <div className="skeleton home-pending" />
        </div>
      ) : null}
      {ready && list.places.length ? (
        <>
          <p className="mt-3 max-w-xl text-sm">
            {newNote(list.mode, areaPhrase(city))}
            {list.mode === 'week' ? ` Since ${dayLabel(list.since, today)}: ${list.places.length} ${list.places.length === 1 ? 'place' : 'places'}.` : ''}
          </p>
          <ul className="mt-5 space-y-3">
            {visible.map((place) => (
              <li key={place.id}><NewPlaceRow place={place} today={today} /></li>
            ))}
          </ul>
          {list.places.length > visible.length ? (
            <button type="button" className="btn mt-5" onClick={() => setShown((current) => ({ ...current, [city]: count + STEP }))}>
              Show more ({list.places.length - visible.length} left)
            </button>
          ) : null}
        </>
      ) : null}
      {ready && !list.places.length ? <p className="mt-4 font-serif text-2xl italic">No dated additions here yet.</p> : null}
    </main>
  )
}
