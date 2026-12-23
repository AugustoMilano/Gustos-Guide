import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { expandCatalog } from '../src/content/expand-catalog.ts'
import { sortExplorePlaces } from '../src/lib/explore-sort.ts'
import { DATE_NIGHT_PROMPT, planNight } from '../src/lib/night-plan.ts'
import {
  decodeNightStops,
  encodeNightStops,
  nightSharePath,
  nightShareUrl,
  planFromSharedStops,
  readNightShare,
} from '../src/lib/night-share.ts'
import { HOME_RECENT_LIMIT, recentPlacesForCity, readRecentPlaces, rememberPlace } from '../src/lib/recent-places.ts'
import type { GuideSummary, SlimPlace } from '../src/types.ts'

const catalog = expandCatalog(JSON.parse(readFileSync(new URL('../src/content/slim-catalog.json', import.meta.url), 'utf8')))
const places = catalog.places
const guides = catalog.guides as GuideSummary[]

function place(partial: Partial<SlimPlace> & Pick<SlimPlace, 'id' | 'name'>): SlimPlace {
  return {
    neighborhood: 'Capitol Hill',
    address: '1 Test',
    lat: 47.6,
    lng: -122.3,
    cuisine: ['cafe'],
    placeType: 'Cafe',
    oneLiner: 'A test row.',
    perfectFor: [],
    periods: [],
    gustoScore: null,
    photo: { source: 'illustration', alt: '', credit: '' },
    appleMapsUrl: 'https://maps.apple.com/',
    guideSlugs: [],
    ...partial,
  }
}

test('score sort puts higher Gusto\'s Scores first and unscored places last', () => {
  const rows = [
    place({ id: 'plain', name: 'Plain' }),
    place({ id: 'low', name: 'Low' }),
    place({ id: 'high', name: 'High' }),
    place({ id: 'also-plain', name: 'Also plain' }),
  ]
  const scores: Record<string, number | null> = { high: 9.2, low: 7.1, plain: null, 'also-plain': null }
  const sorted = sortExplorePlaces(rows, 'score', (id) => scores[id] ?? null)
  assert.deepEqual(sorted.map((row) => row.id), ['high', 'low', 'also-plain', 'plain'])
})

test('distance sort is closest first and leaves unknown distances at the end', () => {
  const rows = [
    place({ id: 'far', name: 'Far' }),
    place({ id: 'near', name: 'Near' }),
    place({ id: 'lost', name: 'Lost' }),
  ]
  const km: Record<string, number | null> = { near: 0.4, far: 3.2, lost: null }
  const sorted = sortExplorePlaces(rows, 'distance', () => null, (row) => km[row.id] ?? null)
  assert.deepEqual(sorted.map((row) => row.id), ['near', 'far', 'lost'])
})

test('price sort keeps unpriced places at the end in both directions', () => {
  const rows = [
    place({ id: 'none', name: 'None' }),
    place({ id: 'mid', name: 'Mid', price: 2 }),
    place({ id: 'cheap', name: 'Cheap', price: 1 }),
    place({ id: 'dear', name: 'Dear', price: 4 }),
  ]
  assert.deepEqual(sortExplorePlaces(rows, 'price-asc', () => null).map((row) => row.id), ['cheap', 'mid', 'dear', 'none'])
  assert.deepEqual(sortExplorePlaces(rows, 'price-desc', () => null).map((row) => row.id), ['dear', 'mid', 'cheap', 'none'])
})

test('newest sort uses addedOn and leaves undated places last', () => {
  const rows = [
    place({ id: 'old', name: 'Old', addedOn: '2026-01-02' }),
    place({ id: 'fresh', name: 'Fresh', addedOn: '2026-12-20' }),
    place({ id: 'undated', name: 'Undated' }),
  ]
  assert.deepEqual(sortExplorePlaces(rows, 'newest', () => null).map((row) => row.id), ['fresh', 'old', 'undated'])
})

test('recent places keep newest first, drop other cities, and cap the home row', () => {
  const store = new Map<string, string>()
  const memory = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
    removeItem: (key: string) => { store.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true })

  rememberPlace('canlis')
  rememberPlace('the-walrus-and-the-carpenter')
  rememberPlace('canlis')
  assert.deepEqual(readRecentPlaces().slice(0, 2), ['canlis', 'the-walrus-and-the-carpenter'])

  const seattle = places.filter((row) => (row.city ?? 'seattle') === 'seattle')
  const eastside = places.filter((row) => row.city === 'eastside')
  const eastsideId = eastside[0]?.id
  assert.ok(eastsideId)
  rememberPlace(eastsideId)
  const home = recentPlacesForCity(seattle)
  assert.ok(home.every((row) => (row.city ?? 'seattle') === 'seattle'))
  assert.equal(home[0]?.id, 'canlis')
  assert.ok(!home.some((row) => row.id === eastsideId))
  assert.ok(home.length <= HOME_RECENT_LIMIT)

  const many = seattle.slice(0, 12).map((row) => row.id)
  for (const id of many) rememberPlace(id)
  assert.equal(recentPlacesForCity(seattle).length, HOME_RECENT_LIMIT)
})

test('recent place storage survives a blocked localStorage', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  assert.deepEqual(readRecentPlaces(), [])
  rememberPlace('canlis')
  assert.deepEqual(recentPlacesForCity(places), [])
})

test('night share stops round-trip and restore the same places in order', () => {
  const planned = planNight(DATE_NIGHT_PROMPT, 'seattle', places, guides)
  assert.ok(planned.picks.length >= 2)
  const ids = planned.picks.map((pick) => pick.place.id)
  const encoded = encodeNightStops(ids)
  assert.equal(encoded, ids.join(','))
  assert.deepEqual(decodeNightStops(encoded), ids)
  assert.deepEqual(decodeNightStops('canlis,not a slug,CANLIS,canlis,<script>'), ['canlis'])

  const path = nightSharePath('seattle', DATE_NIGHT_PROMPT, ids, 'itinerary')
  assert.match(path, /^\/seattle\/night\?/)
  const parsed = readNightShare(path.slice(path.indexOf('?')))
  assert.equal(parsed.q, DATE_NIGHT_PROMPT)
  assert.deepEqual(parsed.stops, ids)
  assert.equal(parsed.mode, 'itinerary')

  const restored = planFromSharedStops(parsed.stops, 'seattle', places, parsed.q, parsed.mode)
  assert.ok(restored)
  assert.deepEqual(restored.picks.map((pick) => pick.place.id), ids)
  assert.equal(restored.mode, 'itinerary')
  assert.equal(restored.legs.length, ids.length - 1)
  assert.match(nightShareUrl('seattle', DATE_NIGHT_PROMPT, ids, 'itinerary'), /gustosguide\.com\/#\/seattle\/night\?/)

  const ramen = planNight('cozy ramen near Capitol Hill under $$', 'seattle', places, guides)
  assert.equal(ramen.mode, 'list')
  const ramenIds = ramen.picks.map((pick) => pick.place.id)
  const ramenShare = readNightShare(nightSharePath('seattle', 'cozy ramen near Capitol Hill under $$', ramenIds, 'list').split('?')[1] ?? '')
  const ramenRestored = planFromSharedStops(ramenShare.stops, 'seattle', places, ramenShare.q, ramenShare.mode)
  assert.equal(ramenRestored?.mode, 'list')
  assert.equal(ramenRestored?.legs.length, 0)
  assert.deepEqual(ramenRestored?.picks.map((pick) => pick.place.id), ramenIds)

  const missing = planFromSharedStops(['not-a-real-place', ids[0]], 'seattle', places)
  assert.deepEqual(missing?.picks.map((pick) => pick.place.id), [ids[0]])
  assert.equal(planFromSharedStops(['not-a-real-place'], 'seattle', places), null)
})
