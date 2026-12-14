import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { cityPath } from '../lib/city.ts'
import { todayIso } from '../lib/close-date.ts'
import { newHeading, newNote, newThisWeek } from '../lib/new-this-week.ts'
import { useApp } from '../state/AppState.tsx'
import type { SlimPlace } from '../types.ts'
import { NewPlaceRow } from './NewPlaceRow.tsx'

const PREVIEW = 4

/** Home section: the first few new places and a link to the full list. */
export function NewThisWeekSection({ places, area }: { places: SlimPlace[]; area: string }) {
  const { gustoScore } = useApp()
  const today = todayIso()
  const list = useMemo(() => newThisWeek(places, today, gustoScore), [places, today, gustoScore])
  if (!list.places.length) return null
  return (
    <section className="mt-8" aria-labelledby="new-this-week" data-new-section>
      <h2 id="new-this-week" className="font-serif text-4xl italic">{newHeading(list.mode)}</h2>
      <p className="mt-2 max-w-xl text-sm">{newNote(list.mode, area)}</p>
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {list.places.slice(0, PREVIEW).map((place) => (
          <li key={place.id}><NewPlaceRow place={place} today={today} /></li>
        ))}
      </ul>
      <p className="mt-4">
        <Link to={cityPath('/new')} className="btn">{list.places.length > PREVIEW ? `See all ${list.places.length}` : 'Open the list'}</Link>
      </p>
    </section>
  )
}
