import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cheapEatsFor } from '../src/lib/collections.ts'
import { placeZone } from '../src/lib/hours.ts'
import { isRestaurant } from '../src/lib/restaurant.ts'
import { permanentlyExcluded } from './permanent-exclusions.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

const ledger = json(join(root, 'data/price-sources-boston-2026-12-14.json'))
const byId = new Map(ledger.places.map((row: { id: string }) => [row.id, row]))
const catalog = json(join(root, 'src/content/boston.json'))

assert.equal(catalog.places.length, 96, 'boston has 96 places')
assert.equal(catalog.guides.length, 8, 'boston has 8 guides')
assert.equal(placeZone('boston'), 'America/New_York')
assert.equal(placeZone('cambridge'), 'America/New_York')
const cambridge = json(join(root, 'src/content/cambridge.json'))
assert.equal(cambridge.places.length, 6, 'cambridge has 6 places')
assert.equal(cambridge.guides.length, 1, 'cambridge has 1 guide')
for (const place of cambridge.places) {
  assert.equal(place.city, 'cambridge')
  assert.equal(place.neighborhood, 'Cambridge & Somerville')
  assert.ok(place.guideSlugs.includes('bos-cambridge-somerville'), place.id)
}
assert.equal(cambridge.guides[0].slug, 'bos-cambridge-somerville')
assert.equal(cambridge.guides[0].city, 'cambridge')
assert.equal(cambridge.guides[0].entries.length, 6)

const others = new Set<string>()
const content = join(root, 'src/content')
for (const name of readdirSync(content)) {
  if (!name.endsWith('.json') || name === 'boston.json' || name === 'cambridge.json' || name.startsWith('slim-') || name === 'apple-links.json' || name === 'photo-sizes.json' || name === 'hidden.json' || name === 'demo.json') continue
  const data = json(join(content, name))
  const list = Array.isArray(data) ? data : Array.isArray(data.places) ? data.places : Object.values(data)
  for (const place of list) if (place && typeof place.id === 'string') others.add(place.id)
}

const seen = new Set<string>()
let priced = 0
for (const place of catalog.places) {
  assert.ok(!seen.has(place.id), 'duplicate ' + place.id)
  assert.ok(!others.has(place.id), place.id + ' collides with another city')
  assert.equal(permanentlyExcluded(place), false, place.id + ' is permanently excluded')
  seen.add(place.id)
  assert.equal(place.city, 'boston')
  assert.equal(place.gustoScore, null, place.id + ' score stays blank')
  assert.ok((place.photos ?? []).every((photo: { isIllustration?: boolean }) => photo.isIllustration), place.id + ' has no photos')
  assert.ok(Number.isFinite(place.lat) && Number.isFinite(place.lng), place.id + ' coords')
  assert.ok(place.muid && place.applePlaceUrl, place.id + ' has an Apple Maps link')
  assert.match(place.id, /^[a-z0-9-]+$/)
  const row = byId.get(place.id)
  // Dec 23, 2026 verified sweep filled two catalog prices with no new ledger rows.
  const verifiedPrices: Record<string, number> = {
    'saltie-girl-boston': 3,
    'halftime-king-of-pizza': 1,
  }
  if (place.price) {
    priced += 1
    if (place.id in verifiedPrices) {
      assert.equal(place.price, verifiedPrices[place.id], place.id + ' verified price')
      assert.equal(row, undefined, place.id + ' stays out of the Dec 14 priced ledger')
    } else {
      assert.ok(row, place.id + ' priced place needs a ledger row')
      assert.equal(row.price, place.price, place.id + ' ledger price matches')
      assert.ok(row.evidence && row.url && row.source, place.id + ' ledger cites a source')
    }
  } else {
    assert.equal(place.price, null, place.id + ' unpriced stays null')
    assert.equal(row, undefined, place.id + ' unpriced place is not in the priced ledger')
  }
}

assert.equal(priced, 90, '90 priced')
assert.equal(catalog.places.filter((place: { price?: number | null }) => place.price == null).length, 6, '6 unpriced')
assert.equal(ledger.places.length, 94, 'one ledger row per Dec 14 priced place')

const guideIds = new Map<string, Set<string>>()
for (const guide of catalog.guides) {
  assert.equal(guide.city, 'boston')
  const ids = new Set<string>()
  for (const entry of guide.entries) {
    assert.ok(seen.has(entry.placeId), guide.slug + ' lists ' + entry.placeId)
    assert.equal(ids.has(entry.placeId), false, guide.slug + ' repeats ' + entry.placeId)
    ids.add(entry.placeId)
    const place = catalog.places.find((row: { id: string }) => row.id === entry.placeId)
    assert.ok(place.guideSlugs.includes(guide.slug), entry.placeId + ' guideSlugs miss ' + guide.slug)
  }
  guideIds.set(guide.slug, ids)
}

const expectCounts: Record<string, number> = {
  'bos-back-bay-south-end': 30,
  'bos-north-end': 17,
  'bos-downtown-beacon-hill': 24,
  'bos-cocktails-bars': 17,
  'bos-italian': 18,
  'bos-coffee-sweets': 17,
  'bos-seafood': 10,
  'bos-seaport': 7,
}
assert.deepEqual(catalog.guides.map((guide: { slug: string }) => guide.slug), Object.keys(expectCounts))
for (const [slug, count] of Object.entries(expectCounts)) assert.equal(guideIds.get(slug)?.size, count, slug)

const area = (slug: string, neighborhoods: string[]) => {
  for (const id of guideIds.get(slug) ?? []) {
    const place = catalog.places.find((row: { id: string }) => row.id === id)
    assert.ok(neighborhoods.includes(place.neighborhood), `${slug} includes ${place.name} in ${place.neighborhood}`)
  }
}
area('bos-back-bay-south-end', ['Back Bay', 'South End'])
area('bos-north-end', ['North End'])
area('bos-downtown-beacon-hill', ['Downtown', 'Beacon Hill', 'Bay Village', 'West End'])
area('bos-seaport', ['Seaport'])

const inGuide = (slug: string, place: { id: string }) => guideIds.get(slug)?.has(place.id) === true
for (const place of catalog.places) {
  const cuisine = place.cuisine[0]
  assert.equal(inGuide('bos-cocktails-bars', place), place.placeType === 'bar' && ['Wine', 'Brewery', 'Pub', 'Cocktails', 'Bar', 'Lounge', 'Rooftop'].includes(cuisine), place.id)
  assert.equal(inGuide('bos-italian', place), cuisine === 'Italian', place.id)
  assert.equal(inGuide('bos-seafood', place), cuisine === 'Seafood', place.id)
  assert.equal(inGuide('bos-coffee-sweets', place), ['Bakery', 'Cafe', 'Ice cream', 'Tea', 'Coffee', 'Bagels', 'Gelato'].includes(cuisine), place.id)
}

const dollars = catalog.places.filter((place: { price?: number | null }) => place.price === 1)
const cheap = cheapEatsFor(catalog.places, 'boston')
assert.equal(cheap.length, dollars.length)
assert.deepEqual(cheap.map((place) => place.id).sort(), dollars.map((place: { id: string }) => place.id).sort())
for (const place of cheap) assert.equal(place.price, 1)

const restaurants = catalog.places.filter((place: { placeType: string; cuisine: string[] }) => isRestaurant(place))
assert.ok(restaurants.length > 0)
assert.ok(restaurants.length < catalog.places.length, 'top lists stay restaurants only')
for (const place of catalog.places) {
  if (place.placeType === 'bar' || place.placeType === 'cafe' || place.placeType === 'bakery' || place.placeType === 'dessert' || place.placeType === 'market') {
    assert.equal(isRestaurant(place), false, place.id + ' stays off a restaurant Top 10')
  }
}

const redirects = readFileSync(join(root, 'public/_redirects'), 'utf8')
const hopPaths = redirects
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => line.split(/\s+/))
  .filter((cols) => cols[1] === '/hop.htm' && cols[2] === '200')
  .map((cols) => cols[0])
const nashvilleHops = hopPaths.filter((path) => path === '/nashville' || path.startsWith('/nashville/'))
const bostonHops = hopPaths.filter((path) => path === '/boston' || path.startsWith('/boston/'))
assert.deepEqual(
  bostonHops,
  nashvilleHops.map((path) => path.replace('/nashville', '/boston')),
  'Boston hop rules should match Nashville',
)

console.log(`hop20 ok (${catalog.places.length} places, ${priced} priced, cheap eats ${cheap.length})`)
