import type { CityId } from './city.ts'
import { areaPhrase, asCityId, cityPath } from './city.ts'
import { formatMiles, milesBetween } from './format.ts'
import type { NightLeg, NightPick, NightResult, NightRole } from './night-plan.ts'
import { canonicalUrl } from './site.ts'
import type { SlimPlace } from '../types.ts'

export const NIGHT_STOPS_PARAM = 'stops'
export const NIGHT_MODE_PARAM = 'mode'
export type NightShareMode = 'list' | 'itinerary'

export function decodeNightMode(raw: string | null | undefined): NightShareMode | null {
  return raw === 'list' || raw === 'itinerary' ? raw : null
}

const MAX_STOPS = 8
const MAX_SLUG = 80
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isNightSlug(value: string): boolean {
  return value.length > 0 && value.length <= MAX_SLUG && SLUG.test(value)
}

/** Ordered place ids, comma-separated, short and safe for a URL. */
export function encodeNightStops(ids: readonly string[]): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of ids) {
    if (!isNightSlug(id) || seen.has(id)) continue
    seen.add(id)
    out.push(id)
    if (out.length >= MAX_STOPS) break
  }
  return out.join(',')
}

export function decodeNightStops(raw: string | null | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(',')) {
    const id = part.trim()
    if (!isNightSlug(id) || seen.has(id)) continue
    seen.add(id)
    out.push(id)
    if (out.length >= MAX_STOPS) break
  }
  return out
}

function walkLeg(miles: number): NightLeg {
  const minutes = Math.max(1, Math.round(miles * 20))
  return { miles, minutes, label: `${formatMiles(miles)} · ${minutes} min walk` }
}

function stopLabel(index: number): string {
  return `Stop ${index + 1}`
}

/**
 * Rebuild a plan from shared slugs. Unknown or closed ids are dropped.
 * Returns null when nothing in this city matches, so the page can fall back to the prompt.
 */
export function planFromSharedStops(
  ids: readonly string[],
  city: CityId,
  places: readonly SlimPlace[],
  query = '',
  mode: NightShareMode | null = null,
): NightResult | null {
  const byId = new Map(places.filter((place) => !place.closed && asCityId(place.city) === city).map((place) => [place.id, place]))
  const picks: NightPick[] = []
  for (const id of ids) {
    const place = byId.get(id)
    if (!place) continue
    const role: NightRole = 'meal'
    picks.push({
      place,
      role,
      label: stopLabel(picks.length),
      why: 'From a shared plan.',
    })
  }
  if (!picks.length) return null
  const sharedMode: NightShareMode = mode ?? (picks.length > 1 ? 'itinerary' : 'list')
  const legs: NightLeg[] = []
  if (sharedMode === 'itinerary') {
    for (let index = 1; index < picks.length; index += 1) {
      legs.push(walkLeg(milesBetween(picks[index - 1].place, picks[index].place)))
    }
  }
  const area = areaPhrase(city)
  const prompt = query.trim().slice(0, 80)
  const summary = prompt ? `Shared plan: ${prompt}` : `Shared plan in ${area}.`
  return {
    mode: sharedMode === 'itinerary' && picks.length > 1 ? 'itinerary' : 'list',
    picks,
    legs,
    gaps: [],
    summary,
  }
}

export function nightShareSearch(query: string, ids: readonly string[], mode: NightShareMode = 'list'): string {
  const params = new URLSearchParams()
  const q = query.trim().slice(0, 400)
  if (q) params.set('q', q)
  const stops = encodeNightStops(ids)
  if (stops) params.set(NIGHT_STOPS_PARAM, stops)
  if (stops) params.set(NIGHT_MODE_PARAM, mode)
  const search = params.toString()
  return search ? `?${search}` : ''
}

export function nightSharePath(city: CityId, query: string, ids: readonly string[], mode: NightShareMode = 'list'): string {
  return `${cityPath('/night', city)}${nightShareSearch(query, ids, mode)}`
}

export function nightShareUrl(city: CityId, query: string, ids: readonly string[], mode: NightShareMode = 'list'): string {
  return canonicalUrl(`#${nightSharePath(city, query, ids, mode)}`)
}

export function readNightShare(search: string): { q: string; stops: string[]; mode: NightShareMode | null } {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  return {
    q: (params.get('q') ?? '').slice(0, 400),
    stops: decodeNightStops(params.get(NIGHT_STOPS_PARAM)),
    mode: decodeNightMode(params.get(NIGHT_MODE_PARAM)),
  }
}
