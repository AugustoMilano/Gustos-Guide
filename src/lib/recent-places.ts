import type { SlimPlace } from '../types.ts'

// Places opened on this device, newest first (C4). The service worker keeps their pages, records and
// photos, so this list is what still opens offline. The city home shows a short slice of the same list.

const KEY = 'gusto.recent-places'
const LIMIT = 20
/** How many recently viewed cards the city home shows. */
export const HOME_RECENT_LIMIT = 8

export function readRecentPlaces(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, LIMIT) : []
  } catch {
    return []
  }
}

export function rememberPlace(id: string): void {
  try {
    const next = [id, ...readRecentPlaces().filter((item) => item !== id)].slice(0, LIMIT)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private mode or a full quota: the list is a convenience only.
  }
}

/** Recently opened places that belong to this city's catalog, newest first. */
export function recentPlacesForCity(places: readonly SlimPlace[], ids: readonly string[] = readRecentPlaces(), limit = HOME_RECENT_LIMIT): SlimPlace[] {
  const byId = new Map(places.map((place) => [place.id, place]))
  const out: SlimPlace[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) continue
    const place = byId.get(id)
    if (!place) continue
    seen.add(id)
    out.push(place)
    if (out.length >= limit) break
  }
  return out
}
