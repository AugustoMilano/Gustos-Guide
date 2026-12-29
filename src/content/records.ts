import { withCloseDate } from '../lib/close-date.ts'
import type { Guide, Place } from '../types.ts'

type RegionFile = { places: Place[]; guides: Guide[] }

function placeRecord(places: Place[]): Record<string, Place> {
  const record: Record<string, Place> = {}
  for (const place of places) record[place.id] = place
  return record
}

const placeLoaders = {
  seattle: () => import('./places.json').then((module) => module.default as unknown as Record<string, Place>),
  eastside: () => import('./eastside.json').then((module) => placeRecord((module.default as RegionFile).places)),
  bainbridge: () => import('./bainbridge.json').then((module) => placeRecord((module.default as RegionFile).places)),
  la: () => import('./la.json').then((module) => placeRecord((module.default as RegionFile).places)),
  santamonica: () => import('./santamonica.json').then((module) => placeRecord((module.default as RegionFile).places)),
  beverlyhills: () => import('./beverlyhills.json').then((module) => placeRecord((module.default as RegionFile).places)),
  malibu: () => import('./malibu.json').then((module) => placeRecord((module.default as RegionFile).places)),
  sf: () => import('./sf.json').then((module) => placeRecord((module.default as RegionFile).places)),
  sandiego: () => import('./sd.json').then((module) => placeRecord((module.default as RegionFile).places)),
  vancouver: () => import('./vancouver.json').then((module) => placeRecord((module.default as RegionFile).places)),
  portland: () => import('./portland.json').then((module) => placeRecord((module.default as RegionFile).places)),
  nyc: () => import('./nyc.json').then((module) => placeRecord((module.default as RegionFile).places)),
  denver: () => import('./denver.json').then((module) => placeRecord((module.default as RegionFile).places)),
  chicago: () => import('./chicago.json').then((module) => placeRecord((module.default as RegionFile).places)),
  nashville: () => import('./nashville.json').then((module) => placeRecord((module.default as RegionFile).places)),
  boston: () => import('./boston.json').then((module) => placeRecord((module.default as RegionFile).places)),
  cambridge: () => import('./cambridge.json').then((module) => placeRecord((module.default as RegionFile).places)),
  pullman: () => import('./palouse.json').then((module) => placeRecord((module.default as RegionFile).places)),
}

const guideLoaders = {
  seattle: () => import('./guides.json').then((module) => module.default as Guide[]),
  eastside: () => import('./eastside.json').then((module) => (module.default as RegionFile).guides),
  bainbridge: () => import('./bainbridge.json').then((module) => (module.default as RegionFile).guides),
  la: () => import('./la.json').then((module) => (module.default as RegionFile).guides),
  santamonica: () => import('./santamonica.json').then((module) => (module.default as RegionFile).guides),
  beverlyhills: () => import('./beverlyhills.json').then((module) => (module.default as RegionFile).guides),
  malibu: () => import('./malibu.json').then((module) => (module.default as RegionFile).guides),
  sf: () => import('./sf.json').then((module) => (module.default as RegionFile).guides),
  sandiego: () => import('./sd.json').then((module) => (module.default as RegionFile).guides),
  vancouver: () => import('./vancouver.json').then((module) => (module.default as RegionFile).guides),
  portland: () => import('./portland.json').then((module) => (module.default as RegionFile).guides),
  nyc: () => import('./nyc.json').then((module) => (module.default as RegionFile).guides),
  denver: () => import('./denver.json').then((module) => (module.default as RegionFile).guides),
  chicago: () => import('./chicago.json').then((module) => (module.default as RegionFile).guides),
  nashville: () => import('./nashville.json').then((module) => (module.default as RegionFile).guides),
  boston: () => import('./boston.json').then((module) => (module.default as RegionFile).guides),
  cambridge: () => import('./cambridge.json').then((module) => (module.default as RegionFile).guides),
  pullman: () => import('./palouse.json').then((module) => (module.default as RegionFile).guides),
}

type BundleKey = keyof typeof placeLoaders

const placeCache = new Map<BundleKey, Promise<Record<string, Place>>>()
const guideCache = new Map<BundleKey, Promise<Guide[]>>()
const fullPlaces = new Map<string, Place>()
const fullGuides = new Map<string, Guide>()

export function rememberPlace(place: Place | null | undefined) {
  if (place?.id) fullPlaces.set(place.id, withCloseDate(place))
}

function rememberGuide(guide: Guide | null | undefined) {
  if (guide?.slug) fullGuides.set(guide.slug, guide)
}

export function peekGuide(slug: string): Guide | undefined {
  return fullGuides.get(slug)
}

function rememberRecord(record: Record<string, Place>) {
  for (const place of Object.values(record)) rememberPlace(place)
}

export function peekPlace(id: string): Place | undefined {
  return fullPlaces.get(id)
}

function bundleKey(city: string): BundleKey {
  if (city === 'eastbay' || city === 'peninsula' || city === 'northbay') return 'sf'
  if (city === 'moscow') return 'pullman'
  if (city === 'sandiego') return 'sandiego'
  if (city in placeLoaders) return city as BundleKey
  return 'seattle'
}

function loadPlaceBundle(key: BundleKey): Promise<Record<string, Place>> {
  const cached = placeCache.get(key)
  if (cached) return cached
  const pending = placeLoaders[key]().then((record) => {
    rememberRecord(record)
    return record
  })
  placeCache.set(key, pending)
  return pending
}

function loadGuideBundle(key: BundleKey): Promise<Guide[]> {
  const cached = guideCache.get(key)
  if (cached) return cached
  const pending = guideLoaders[key]().then((guides) => {
    for (const guide of guides) rememberGuide(guide)
    return guides
  })
  guideCache.set(key, pending)
  return pending
}

let placesPromise: Promise<Record<string, Place>> | null = null
let guidesPromise: Promise<Guide[]> | null = null

export function loadPlaces(): Promise<Record<string, Place>> {
  placesPromise ??= Promise.all((Object.keys(placeLoaders) as BundleKey[]).map((key) => loadPlaceBundle(key))).then((files) => {
    const places: Record<string, Place> = {}
    for (const file of files) Object.assign(places, file)
    return places
  })
  return placesPromise
}

export function loadGuides(): Promise<Guide[]> {
  guidesPromise ??= Promise.all((Object.keys(guideLoaders) as BundleKey[]).map((key) => loadGuideBundle(key))).then((files) => files.flat())
  return guidesPromise
}

export async function loadPlace(id: string, city: string | undefined, fallbackCity: string): Promise<Place | undefined> {
  const first = bundleKey(city || fallbackCity)
  const record = await loadPlaceBundle(first)
  if (record[id] || city) return record[id]
  for (const key of Object.keys(placeLoaders) as BundleKey[]) {
    if (key === first) continue
    const next = await loadPlaceBundle(key)
    if (next[id]) return next[id]
  }
  return undefined
}

const guideFiles = new Map<string, Promise<Guide | undefined>>()

function loadGuideFile(slug: string): Promise<Guide | undefined> {
  const cached = guideFiles.get(slug)
  if (cached) return cached
  const pending = /^[a-z0-9-]+$/.test(slug) && typeof fetch === 'function'
    ? fetch(`/gd/${slug}.json`, { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() as Promise<{ guide?: Guide }> : null))
      .then((file) => (file?.guide?.slug === slug && Array.isArray(file.guide.entries) ? file.guide : undefined))
      .then((guide) => {
        if (guide) rememberGuide(guide)
        return guide
      })
      .catch(() => undefined)
    : Promise.resolve(undefined)
  guideFiles.set(slug, pending)
  return pending
}

export async function loadGuide(slug: string, city: string | undefined, fallbackCity: string): Promise<Guide | undefined> {
  const key = bundleKey(city || fallbackCity)
  if (!guideCache.has(key)) {
    const own = await loadGuideFile(slug)
    if (own) return own
  }
  const guides = await loadGuideBundle(key)
  return guides.find((guide) => guide.slug === slug)
}
