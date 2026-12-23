import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ensureAllCities } from '../content/load.ts'
import { REGIONS, cityPath, writeRegionMemory, type CityId } from '../lib/city.ts'
import { viewTransition } from '../lib/motion.ts'
import { rememberExploreDistanceSort } from '../lib/explore-memory.ts'
import { hapticImpact } from '../lib/haptics.ts'
import { closestCity, locate, saveNearMe } from '../lib/near-me.ts'
import { placesForCity } from '../lib/use-city.ts'

type Problem = 'denied' | 'unavailable' | 'far'

/**
 * City-picker quick action. Same locate + session fix as the homepage Near me card, then open
 * the closest city or sub-area (Eastside, the Bay Area splits, Moscow) that has a place within
 * range. A miss leaves the city list in place and says why.
 */
export function NearMePicker() {
  const navigate = useNavigate()
  const [locating, setLocating] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)

  async function go() {
    if (locating) return
    hapticImpact()
    setProblem(null)
    setLocating(true)
    const result = await locate()
    if (!('spot' in result)) {
      setLocating(false)
      setProblem(result.error)
      return
    }
    await ensureAllCities().catch(() => undefined)
    const cities = REGIONS.flatMap((region) => region.areas).map((city: CityId) => ({
      city,
      places: placesForCity(city),
    }))
    const match = cities.some((item) => item.places.length > 0)
      ? closestCity(result.spot, cities)
      : null
    setLocating(false)
    if (!match) {
      setProblem(cities.some((item) => item.places.length > 0) ? 'far' : 'unavailable')
      return
    }
    saveNearMe(result.spot)
    rememberExploreDistanceSort(match.city)
    writeRegionMemory(match.city)
    navigate(cityPath('/explore', match.city), viewTransition())
  }

  let note = ''
  if (problem === 'denied') note = "Location is off for this site, so we can't find a nearby city. Turn it on in your browser settings, or pick a city below."
  else if (problem === 'unavailable') note = "We couldn't get your location right now. Try again, or pick a city below."
  else if (problem === 'far') note = "No Gusto's Guide cities near you yet, pick one below."

  return (
    <div className="near-cta near-cta-picker">
      <button type="button" className="near-cta-btn" aria-busy={locating || undefined} onClick={() => void go()}>
        <span className="near-cta-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="22" height="22"><path d="M14 2 2 7l5 2 2 5 5-12Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg>
        </span>
        <span className="near-cta-copy">
          <strong>{locating ? 'Finding you…' : 'Near me'}</strong>
          <small>{locating ? 'Allow location if your browser asks' : 'Closest city first, on the map'}</small>
        </span>
        <svg className="near-cta-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="near-cta-live" role="status" aria-live="polite">
        {note ? (
          <div className="near-cta-note">
            <p>{note}</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
