import { Link } from 'react-router-dom'
import { cityPath } from '../lib/city.ts'
import { placeCity } from '../lib/use-city.ts'
import { useApp } from '../state/AppState.tsx'
import type { SlimPlace } from '../types.ts'
import { PlaceMeta, placeCardMeta } from './PlaceName.tsx'
import { PlaceThumb } from './PlaceThumb.tsx'
import { ScoreBadge } from './ScoreBadge.tsx'

/** City-home strip of places opened on this device. Hidden when the list is empty. */
export function RecentlyViewedSection({ places }: { places: SlimPlace[] }) {
  const app = useApp()
  if (!places.length) return null
  return (
    <section className="recent-viewed mt-8" aria-labelledby="recently-viewed" data-recent-section>
      <h2 id="recently-viewed" className="font-serif text-4xl italic">Recently viewed</h2>
      <div className="recent-viewed-row strip-scroll mt-4 flex snap-x items-stretch gap-3 overflow-x-auto pb-3">
        {places.map((place) => {
          const score = app.gustoScore(place.id)
          return (
            <Link
              key={place.id}
              to={cityPath(`/place/${place.id}`, placeCity(place))}
              className="toc-card recent-viewed-card flex w-52 shrink-0 snap-start flex-col sm:w-60"
              data-recent-card={place.id}
            >
              <span className="toc-shot card-shot is-small relative overflow-hidden bg-navy [&_.place-art]:aspect-auto [&_.place-art]:h-full">
                <PlaceThumb place={place} uploads={app.photos} sizes="208px" />
              </span>
              <span className="toc-pad flex flex-1 flex-col">
                {typeof score === 'number' ? (
                  <span className="toc-badge">
                    <ScoreBadge score={score} size="sm" />
                  </span>
                ) : null}
                <span className="mt-2 font-serif text-xl italic leading-tight">{place.name}</span>
                <PlaceMeta parts={placeCardMeta(place)} className="mt-2 line-clamp-2 text-xs font-bold tracking-wide uppercase" />
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
