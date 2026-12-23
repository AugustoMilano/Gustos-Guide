import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ensureRegion } from '../content/load.ts'
import { areaName, cityPath, regionOf, type CityId } from '../lib/city.ts'
import { rememberExploreDistanceSort } from '../lib/explore-memory.ts'
import { hapticImpact } from '../lib/haptics.ts'
import { formatDistance, locate, nearestKm, saveNearMe, FAR_KM } from '../lib/near-me.ts'
import { viewTransition } from '../lib/motion.ts'
import { placesForCity } from '../lib/use-city.ts'

type Problem = { kind: 'denied' | 'unavailable' } | { kind: 'far'; km: number }

/**
 * City-home quick action. It runs the same Near me as the map's chip: ask for the location on tap,
 * keep the fix for this tab, and open the city map with the list sorted by distance and the map
 * centred on the reader. Anything that cannot do that says why and offers the plain city map.
 */
export function NearMeCta({ city, children }: { city: CityId; children?: ReactNode }) {
  const navigate = useNavigate()
  const [locating, setLocating] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const area = areaName(city)

  async function go() {
    if (locating) return
    hapticImpact()
    setProblem(null)
    setLocating(true)
    const result = await locate()
    if (!('spot' in result)) {
      setLocating(false)
      setProblem({ kind: result.error })
      return
    }
    // The city's places may still be loading on a slow connection; the far check needs them.
    await ensureRegion(city).catch(() => undefined)
    const km = nearestKm(result.spot, placesForCity(city))
    setLocating(false)
    if (km != null && km > FAR_KM) {
      setProblem({ kind: 'far', km })
      return
    }
    saveNearMe(result.spot)
    rememberExploreDistanceSort(city)
    navigate(cityPath('/explore'), viewTransition())
  }

  let note = ''
  if (problem?.kind === 'denied') note = `Location is off for this site, so we can't sort by distance. Turn it on in your browser settings, or browse the ${area} map.`
  else if (problem?.kind === 'unavailable') note = `We couldn't get your location right now. Try again, or browse the ${area} map.`
  else if (problem?.kind === 'far') note = `You're about ${formatDistance(problem.km, regionOf(city))} from ${area}, too far to sort by distance. Browse the ${area} map instead.`

  return (
    <div className="near-cta">
      <div className="near-cta-row">
      <button type="button" className="near-cta-btn" aria-busy={locating || undefined} onClick={() => void go()}>
        <span className="near-cta-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="22" height="22"><path d="M14 2 2 7l5 2 2 5 5-12Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg>
        </span>
        <span className="near-cta-copy">
          <strong>{locating ? 'Finding you…' : 'Near me'}</strong>
          <small>{locating ? 'Allow location if your browser asks' : `Closest places first, on the map`}</small>
        </span>
        <svg className="near-cta-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {children}
      </div>
      <div className="near-cta-live" role="status" aria-live="polite">
        {note ? (
          <div className="near-cta-note">
            <p>{note}</p>
            <Link className="btn btn-coral text-sm" to={cityPath('/explore')}>Open the {area} map</Link>
          </div>
        ) : null}
      </div>
    </div>
  )
}
