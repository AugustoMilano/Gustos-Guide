// "Near me" for the map list (E1). Location is asked only when the reader taps the chip, and the
// choice (with the last fix) lives in sessionStorage, so it ends with the tab.
import type { CityId, RegionId } from './city.ts'

export type Spot = { lat: number; lng: number }
const KEY = 'gusto.near-me'

export function readNearMe(): Spot | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return raw && typeof raw.lat === 'number' && typeof raw.lng === 'number' ? { lat: raw.lat, lng: raw.lng } : null
  } catch {
    return null
  }
}

export function saveNearMe(spot: Spot | null): void {
  try {
    if (spot) sessionStorage.setItem(KEY, JSON.stringify(spot))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Private mode: the sort still works for this page view.
  }
}

export type LocateResult = { spot: Spot } | { error: 'denied' | 'unavailable' }

export function locate(): Promise<LocateResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve({ error: 'unavailable' })
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ spot: { lat: position.coords.latitude, lng: position.coords.longitude } }),
      (error) => resolve({ error: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 10000 },
    )
  })
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: Spot, b: Spot): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Kilometres in Vancouver, miles in the US cities. */
export function formatDistance(km: number, region: RegionId): string {
  const metric = region === 'vancouver'
  const value = metric ? km : km / 1.609344
  const unit = metric ? 'km' : 'mi'
  if (value < 0.1) return `0.1 ${unit}`
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${unit}`
}

/** A reader farther than this from every place in a city is not "near" it (about 50 miles). */
export const FAR_KM = 80

/** Distance in km from a spot to the closest of the given places, or null with no places. */
export function nearestKm(spot: Spot, places: readonly Spot[]): number | null {
  let best: number | null = null
  for (const place of places) {
    const km = distanceKm(spot, place)
    if (best == null || km < best) best = km
  }
  return best
}

/** True when a fix is too far from the city's places for a distance sort to mean anything. */
export function isFarFromCity(spot: Spot, places: readonly Spot[]): boolean {
  const km = nearestKm(spot, places)
  return km != null && km > FAR_KM
}

/** Fly the map to Near me only when the reader is actually among this city's pins. */
export const NEAR_FOCUS_KM = 3
/** Extra margin around the city's pin box so a nearby edge still counts as in town. */
export const FOCUS_MARGIN_KM = 2

function kmToLat(km: number): number {
  return km / 111.32
}

function kmToLng(km: number, lat: number): number {
  const scale = Math.cos((lat * Math.PI) / 180)
  return km / (111.32 * Math.max(0.2, Math.abs(scale)))
}

/** True when the spot sits inside the places' bounding box, expanded by `marginKm`. */
export function insidePinBounds(spot: Spot, places: readonly Spot[], marginKm = FOCUS_MARGIN_KM): boolean {
  let south = Infinity
  let north = -Infinity
  let west = Infinity
  let east = -Infinity
  for (const place of places) {
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue
    if (place.lat < south) south = place.lat
    if (place.lat > north) north = place.lat
    if (place.lng < west) west = place.lng
    if (place.lng > east) east = place.lng
  }
  if (!Number.isFinite(south)) return false
  const midLat = (south + north) / 2
  const dLat = kmToLat(marginKm)
  const dLng = kmToLng(marginKm, midLat)
  return spot.lat >= south - dLat && spot.lat <= north + dLat && spot.lng >= west - dLng && spot.lng <= east + dLng
}

/**
 * Near me still sorts and labels distances anywhere inside FAR_KM. The map should
 * only fly to the reader when they are among this city's pins — otherwise a
 * Seattle map with a Redmond fix (~16 km, still under FAR_KM) would zoom to the
 * Eastside and hide every Seattle pin.
 */
export function shouldFocusNearMe(spot: Spot, places: readonly Spot[]): boolean {
  if (!places.length) return false
  const km = nearestKm(spot, places)
  if (km != null && km <= NEAR_FOCUS_KM) return true
  return insidePinBounds(spot, places, FOCUS_MARGIN_KM)
}

/** The closest city or sub-area that has a catalog place within FAR_KM, or null if none do. */
export function closestCity(spot: Spot, cities: readonly { city: CityId; places: readonly Spot[] }[]): { city: CityId; km: number } | null {
  let best: { city: CityId; km: number } | null = null
  for (const { city, places } of cities) {
    const km = nearestKm(spot, places)
    if (km == null || km > FAR_KM) continue
    if (!best || km < best.km) best = { city, km }
  }
  return best
}
