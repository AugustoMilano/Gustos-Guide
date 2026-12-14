import { Link } from 'react-router-dom'
import { cityPath } from '../lib/city.ts'
import { addedLabel } from '../lib/new-this-week.ts'
import { placeCity } from '../lib/use-city.ts'
import { useApp } from '../state/AppState.tsx'
import type { SlimPlace } from '../types.ts'
import { PlaceName, PlaceMeta, placeCardMeta } from './PlaceName.tsx'
import { PlaceThumb } from './PlaceThumb.tsx'
import { ScoreBadge } from './ScoreBadge.tsx'

/** One row in the New this week list. The score badge shows only when the place has a Gusto's Score. */
export function NewPlaceRow({ place, today }: { place: SlimPlace; today: string }) {
  const app = useApp()
  const score = app.gustoScore(place.id)
  return (
    <Link to={cityPath(`/place/${place.id}`, placeCity(place))} className={`new-row glass${typeof score === 'number' ? ' has-score' : ''}`} data-new-row>
      <span className="new-row-shot">
        <PlaceThumb place={place} uploads={app.photos} sizes="58px" />
      </span>
      <span className="place-row-copy">
        <PlaceName name={place.name} className="italic leading-tight" />
        <PlaceMeta parts={placeCardMeta(place)} className="mt-1 text-xs font-bold tracking-wide uppercase" />
        {place.addedOn ? <span className="new-added mt-1 block text-xs font-bold">{addedLabel(place.addedOn, today)}</span> : null}
      </span>
      {typeof score === 'number' ? <span className="score-col"><ScoreBadge score={score} size="sm" /></span> : null}
    </Link>
  )
}
