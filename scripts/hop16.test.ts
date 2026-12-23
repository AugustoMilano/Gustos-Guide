import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

// Nashville: Apple Maps data only, scores blank, no photos, every price has a cited source.
const ledger = json('../data/price-sources-2026-12-14-nashville.json')
const byId = new Map<string, { source?: string; price?: number | null; evidence?: string }>(ledger.places.map((row: { id: string }) => [row.id, row]))
const catalog = json('../src/content/nashville.json')
assert.equal(catalog.places.length, 16, 'nashville has 16 places')
const others = new Set<string>()
for (const file of ['denver', 'chicago']) for (const place of json('../src/content/' + file + '.json').places) others.add(place.id)
const seen = new Set<string>()
for (const place of catalog.places) {
  assert.ok(!seen.has(place.id), 'duplicate ' + place.id)
  assert.ok(!others.has(place.id), place.id + ' collides with another city')
  seen.add(place.id)
  assert.equal(place.city, 'nashville')
  assert.equal(place.gustoScore, null, place.id + ' score stays blank')
  assert.ok((place.photos ?? []).every((photo: { isIllustration?: boolean }) => photo.isIllustration), place.id + ' has no photos')
  assert.ok(Number.isFinite(place.lat) && Number.isFinite(place.lng), place.id + ' coords')
  assert.ok(place.muid && place.applePlaceUrl, place.id + ' has an Apple Maps link')
  const row = byId.get(place.id)
  assert.ok(row, place.id + ' has a ledger row')
  // Dec 23, 2026 verified sweep filled catalog prices Apple Maps had left blank.
  const verifiedPrices: Record<string, number> = {
    monells: 1,
    'the-butter-milk-ranch': 2,
    'the-stillery': 2,
    pucketts: 2,
    'southern-grist-brewing-co': 2,
    'st-vito-focacceria': 2,
    'princes-hot-chicken': 1,
    'hattie-bs-hot-chicken': 1,
    'the-twelve-thirty-club': 4,
  }
  if (place.price) {
    if (place.id in verifiedPrices) {
      assert.equal(place.price, verifiedPrices[place.id], place.id + ' verified price')
      assert.equal(row.price, null, place.id + ' remains unpriced in the Apple Maps ledger')
    } else {
      assert.equal(row.source, 'Apple Maps', place.id + ' price needs a ledger source')
      assert.equal(row.price, place.price, place.id + ' ledger price matches')
      assert.match(row.evidence ?? '', /PRICE_RANGE score [1-4] of 4/)
    }
  } else {
    assert.equal(row.price, null, place.id + ' unpriced in ledger too')
  }
}
assert.equal(catalog.places.filter((place: { price?: number }) => place.price).length, 16, '16 priced')
for (const guide of catalog.guides) {
  assert.equal(guide.city, 'nashville')
  for (const entry of guide.entries) assert.ok(seen.has(entry.placeId), guide.slug + ' lists ' + entry.placeId)
}
console.log('hop16 ok')
