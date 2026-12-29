import indexUrl from './slim-index.json?url'
import { expandCatalog, type SlimFile } from './expand-catalog.ts'
import { areasFor, asCityId, cityFromPath, REGIONS, type CityId, type RegionId } from '../lib/city.ts'
import { withCloseDate } from '../lib/close-date.ts'
import type { Guide, GuideSummary, Place, SlimPlace } from '../types.ts'

const cityFiles: Record<string, () => Promise<string>> = {
  seattle: () => import('./slim-city-seattle.json?url').then((module) => module.default),
  eastside: () => import('./slim-city-eastside.json?url').then((module) => module.default),
  bainbridge: () => import('./slim-city-bainbridge.json?url').then((module) => module.default),
  la: () => import('./slim-city-la.json?url').then((module) => module.default),
  santamonica: () => import('./slim-city-santamonica.json?url').then((module) => module.default),
  beverlyhills: () => import('./slim-city-beverlyhills.json?url').then((module) => module.default),
  malibu: () => import('./slim-city-malibu.json?url').then((module) => module.default),
  sf: () => import('./slim-city-sf.json?url').then((module) => module.default),
  eastbay: () => import('./slim-city-eastbay.json?url').then((module) => module.default),
  peninsula: () => import('./slim-city-peninsula.json?url').then((module) => module.default),
  northbay: () => import('./slim-city-northbay.json?url').then((module) => module.default),
  sandiego: () => import('./slim-city-sandiego.json?url').then((module) => module.default),
  vancouver: () => import('./slim-city-vancouver.json?url').then((module) => module.default),
  portland: () => import('./slim-city-portland.json?url').then((module) => module.default),
  nyc: () => import('./slim-city-nyc.json?url').then((module) => module.default),
  denver: () => import('./slim-city-denver.json?url').then((module) => module.default),
  chicago: () => import('./slim-city-chicago.json?url').then((module) => module.default),
  nashville: () => import('./slim-city-nashville.json?url').then((module) => module.default),
  boston: () => import('./slim-city-boston.json?url').then((module) => module.default),
  cambridge: () => import('./slim-city-cambridge.json?url').then((module) => module.default),
  pullman: () => import('./slim-city-pullman.json?url').then((module) => module.default),
  moscow: () => import('./slim-city-moscow.json?url').then((module) => module.default),
}

export type IndexFile = {
  updatedAt: string
  placeCount: number
  hiddenCount: number
  places: SlimPlace[]
  guides: GuideSummary[]
}

export const catalog: IndexFile = {
  updatedAt: '',
  placeCount: 0,
  hiddenCount: 0,
  places: [],
  guides: [],
}

const placeById = new Map<string, SlimPlace>()
let phase = 0
let generation = 0
const listeners = new Set<() => void>()

export function subscribeCatalog(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 0 while the first city is in flight, a rising count as cities arrive, -1 when the first fetch failed. */
export function catalogPhase(): number {
  return phase < 0 ? -1 : generation
}

function emit(next: number) {
  if (next < 0) phase = -1
  else {
    phase = 1
    generation += 1
  }
  for (const listener of listeners) listener()
}

const loadedCities = new Set<string>()
const cityJobs = new Map<string, Promise<void>>()

export function cityLoaded(city: string): boolean {
  return loadedCities.has(city)
}

/** True once every area in the region is in memory, so a regional rank is not missing a neighbor. */
export function regionReady(region: RegionId): boolean {
  const row = REGIONS.find((item) => item.id === region)
  return Boolean(row && row.areas.every((id) => loadedCities.has(id)))
}

function cityFileUrl(city: string): Promise<string> {
  const load = cityFiles[city]
  if (!load) return Promise.reject(new Error(`missing catalog for ${city}`))
  return load()
}

function addCity(file: SlimFile) {
  const expanded = expandCatalog(file)
  if (expanded.updatedAt) catalog.updatedAt = expanded.updatedAt
  if (typeof expanded.hiddenCount === 'number') catalog.hiddenCount = expanded.hiddenCount
  const seen = new Set(catalog.places.map((place) => place.id))
  const places = expanded.places.filter((place) => !seen.has(place.id))
  if (places.length) catalog.places = catalog.places.concat(places)
  const seenGuides = new Set(catalog.guides.map((guide) => guide.slug))
  const guides = expanded.guides.filter((guide) => !seenGuides.has(guide.slug))
  if (guides.length) catalog.guides = catalog.guides.concat(guides)
  catalog.placeCount = catalog.places.length
  for (const place of expanded.places) placeById.set(place.id, place)
}

/** Fetch one city's slim places and guides. Later cities are added; nothing already loaded is dropped. */
export function ensureCity(city: string): Promise<void> {
  const id = asCityId(city)
  if (loadedCities.has(id)) return Promise.resolve()
  const pending = cityJobs.get(id)
  if (pending) return pending
  const job = cityFileUrl(id).then((url) => fetch(url, { credentials: 'same-origin' }))
    .then((response) => {
      if (!response.ok) throw new Error(id)
      return response.json() as Promise<SlimFile>
    })
    .then((file) => {
      addCity(file)
      loadedCities.add(id)
      emit(1)
    })
    .catch((error: unknown) => {
      if (loadedCities.size === 0) emit(-1)
      throw error
    })
    .finally(() => {
      cityJobs.delete(id)
    })
  cityJobs.set(id, job)
  return job
}

export function ensureRegion(city: string): Promise<void> {
  const ids = areasFor(asCityId(city)).map((area) => area.id)
  return Promise.all(ids.map((id) => ensureCity(id))).then(() => undefined)
}

export function ensureAllCities(): Promise<void> {
  return Promise.all(Object.keys(cityFiles).map((id) => ensureCity(id))).then(() => undefined)
}

function onLanding(): boolean {
  if (typeof window === 'undefined') return false
  const path = window.location.hash.replace(/^#/, '').split('?')[0]
  return path === '' || path === '/'
}

function routeCity(): CityId {
  if (typeof window === 'undefined') return 'seattle'
  return cityFromPath(window.location.hash.replace(/^#/, '') || '/')
}

type PlaceBoot = { id: string; data: Promise<Place | null>; done: boolean; value: Place | null }
const boot = (globalThis as { __placeBoot?: PlaceBoot }).__placeBoot

// A place deep link renders from its own small file first; the 100 KB catalog waits until the page
// has loaded so it does not compete with the hero photo (C1). Every other route fetches it at once.
function afterLoad(): Promise<void> {
  if (!boot || typeof document === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    const go = () => setTimeout(resolve, 0)
    if (document.readyState === 'complete') go()
    else window.addEventListener('load', go, { once: true })
  })
}

export const catalogReady: Promise<void> = afterLoad()
  .then(async () => {
    const response = await fetch(indexUrl, { credentials: 'same-origin' })
    if (!response.ok) throw new Error('catalog index')
    const index = await response.json() as { u?: string; h?: number }
    if (index.u) catalog.updatedAt = index.u
    if (typeof index.h === 'number') catalog.hiddenCount = index.h
    // The city picker lists no places. Its Seattle download waits until a page or a search asks for it.
    if (!onLanding()) await ensureCity(routeCity())
  })
  .catch(() => {
    if (loadedCities.size === 0) emit(-1)
  })

/** The deep-linked place's own record when it has already arrived (C1). */
export function bootPlace(id: string): Place | undefined {
  return boot && boot.id === id && boot.done && boot.value?.id === id ? withCloseDate(boot.value) : undefined
}

/** True while the deep-linked place's own record is still in flight. */
export function bootPending(id: string): boolean {
  return Boolean(boot && boot.id === id && !boot.done)
}

/** Resolves when the deep-linked place's own record settles (immediately when there is none). */
export function bootSettled(): Promise<unknown> {
  return boot ? boot.data : Promise.resolve()
}

export function slimById(id: string): SlimPlace | undefined {
  return placeById.get(id)
}

type Records = typeof import('./records.ts')
let recordsMod: Records | null = null
let recordsJob: Promise<Records> | null = null

function loadRecords(): Promise<Records> {
  recordsJob ??= import('./records.ts').then((mod) => {
    recordsMod = mod
    return mod
  })
  return recordsJob
}

/** A full guide already loaded for this slug, so a remount can skip the skeleton. */
export function peekGuide(slug: string): Guide | undefined {
  return recordsMod?.peekGuide(slug)
}

/** Full place record already loaded for this id, including the deep-linked boot record. */
export function peekPlace(id: string): Place | undefined {
  return recordsMod?.peekPlace(id) ?? bootPlace(id)
}

export async function loadPlaces(): Promise<Record<string, Place>> {
  const records = await loadRecords()
  return records.loadPlaces()
}

export async function loadGuides(): Promise<Guide[]> {
  const records = await loadRecords()
  return records.loadGuides()
}

export async function loadPlace(id: string): Promise<Place | undefined> {
  if (boot && boot.id === id) {
    const own = await boot.data
    if (own && own.id === id) {
      const records = await loadRecords()
      records.rememberPlace(own)
      return own
    }
  }
  const slim = placeById.get(id)
  const records = await loadRecords()
  return records.loadPlace(id, slim?.city, routeCity())
}

export async function loadGuide(slug: string): Promise<Guide | undefined> {
  const summary = catalog.guides.find((guide) => guide.slug === slug)
  const records = await loadRecords()
  // A region bundle already in memory answers at once; otherwise the guide's own small file
  // (about 8 KB) beats downloading every guide in the region (Seattle's bundle is 410 KB).
  return records.loadGuide(slug, summary?.city, routeCity())
}
