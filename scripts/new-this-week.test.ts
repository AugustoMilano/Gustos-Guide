import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expandCatalog, type SlimFile } from '../src/content/expand-catalog.ts'
import { addedLabel, dayLabel, daysBefore, isDay, newThisWeek, NEW_DAYS, RECENT_COUNT } from '../src/lib/new-this-week.ts'
import { buildSlimParts } from './write-slim-catalog.mjs'

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const TODAY = '2026-12-14'
const p = (id: string, addedOn?: string, extra: Record<string, unknown> = {}) => ({ id, name: id, addedOn, ...extra })

// Date helpers: plain dates, no time zone drift.
assert.equal(daysBefore('2026-12-14', 6), '2026-12-08')
assert.equal(daysBefore('2027-01-03', 7), '2026-12-27')
assert.equal(daysBefore('2028-03-01', 1), '2028-02-29')
assert.ok(isDay('2026-12-14') && !isDay('2026-13-01') && !isDay('2026-02-30') && !isDay('Dec 14') && !isDay(undefined))
assert.equal(dayLabel('2026-12-08', TODAY), 'Dec 8')
assert.equal(dayLabel('2025-12-08', TODAY), 'Dec 8, 2025')
assert.equal(addedLabel(TODAY, TODAY), 'Added today')
assert.equal(addedLabel('2026-12-13', TODAY), 'Added yesterday')
assert.equal(addedLabel('2026-12-09', TODAY), 'Added Dec 9')

// The window is the last 7 days, today included: Dec 8 through Dec 14.
const week = newThisWeek([p('a', '2026-12-14'), p('b', '2026-12-08'), p('c', '2026-12-07'), p('d', '2026-10-18')], TODAY)
assert.equal(NEW_DAYS, 7)
assert.equal(week.mode, 'week')
assert.deepEqual(week.places.map((place) => place.id), ['a', 'b'])
assert.equal(week.since, '2026-12-08')

// Same day: scored first, then public rating, then name. Newest day first.
const order = newThisWeek(
  [p('zed', '2026-12-13'), p('amy', '2026-12-13'), p('rated', '2026-12-13', { publicRating: { value: 4.8, count: 9, source: 'Yelp' } }), p('scored', '2026-12-13'), p('latest', '2026-12-14')],
  TODAY,
  (id) => (id === 'scored' ? 8.1 : null),
)
assert.deepEqual(order.places.map((place) => place.id), ['latest', 'scored', 'rated', 'amy', 'zed'])

// Closed, undated, malformed and future-dated places never show.
const hidden = newThisWeek([p('open', '2026-12-12'), p('shut', '2026-12-12', { closed: true }), p('none'), p('bad', '2026-02-30'), p('future', '2026-12-20')], TODAY)
assert.deepEqual(hidden.places.map((place) => place.id), ['open'])

// Nothing in the window: fall back to the latest additions, whole days at a time, never empty.
const old = [p('s1', '2026-11-14'), p('s2', '2026-10-22'), ...Array.from({ length: 400 }, (_, i) => p('launch' + i, '2026-10-18'))]
const recent = newThisWeek(old, TODAY)
assert.equal(recent.mode, 'recent')
assert.deepEqual(recent.places.map((place) => place.id), ['s1', 's2'], 'a launch day bigger than the cap is not padded in')
// A city whose only day is bigger than the cap still shows the cap.
const launchOnly = newThisWeek(Array.from({ length: 120 }, (_, i) => p('v' + String(i).padStart(3, '0'), '2026-11-03')), TODAY)
assert.equal(launchOnly.mode, 'recent')
assert.equal(launchOnly.places.length, RECENT_COUNT)
// Several small days add up to the cap.
const small = newThisWeek(Array.from({ length: 30 }, (_, i) => p('x' + i, daysBefore('2026-11-30', Math.floor(i / 3)))), TODAY)
assert.equal(small.mode, 'recent')
assert.equal(small.places.length, RECENT_COUNT)
assert.equal(small.places[0]?.addedOn, '2026-11-30')
// No dated places at all: empty, and nothing is invented.
assert.deepEqual(newThisWeek([p('a'), p('b')], TODAY).places, [])

// The catalog: every place carries a real addedOn, and no place is dated after the catalog's own date.
const files: [string, (doc: any) => any[]][] = [
  ['places', (doc) => Object.values(doc)],
  ['index', (doc) => doc.places],
  ...['eastside', 'bainbridge', 'la', 'santamonica', 'beverlyhills', 'malibu', 'sf', 'sd', 'vancouver', 'portland', 'nyc', 'denver', 'chicago', 'nashville', 'boston', 'cambridge', 'palouse'].map((name): [string, (doc: any) => any[]] => [name, (doc) => doc.places]),
]
const ledger = json('../data/added-on-ledger-2026-12-14.json')
const dayById = new Map<string, { addedOn: string; commit: string }>(ledger.places.map((row: { id: string; addedOn: string; commit: string }) => [row.id, row]))
let total = 0
for (const [name, rows] of files) {
  for (const place of rows(json('../src/content/' + name + '.json'))) {
    total += 1
    assert.ok(isDay(place.addedOn), name + ':' + place.id + ' needs addedOn (YYYY-MM-DD)')
    assert.ok(place.addedOn >= '2026-10-18', name + ':' + place.id + ' predates the guide')
    assert.ok(place.addedOn <= new Date().toISOString().slice(0, 10), name + ':' + place.id + ' is dated in the future')
    const row = dayById.get(place.id)
    // Places added after the backfill are not in the ledger; every backfilled place matches it.
    if (row) {
      assert.equal(place.addedOn, row.addedOn, place.id + ' differs from the git ledger')
      assert.match(row.commit, /^[0-9a-f]{7}$/, place.id + ' ledger row needs its commit')
    }
  }
}
assert.ok(total >= 1900, 'checked every content file, got ' + total)
assert.ok(dayById.size >= 1436, 'ledger covers the 1,436 places in the catalog at 8adafcd')

// The compact catalog the site loads carries addedOn through to the places the pages read.
const { byCity } = buildSlimParts()
let slimPlaces = 0
for (const doc of Object.values(byCity) as SlimFile[]) {
  for (const place of expandCatalog(doc).places) {
    slimPlaces += 1
    assert.ok(isDay(place.addedOn), place.id + ' lost addedOn in the slim catalog')
  }
}
assert.ok(slimPlaces >= 1436)
// An older cached city file with no addedOn column still loads, and just has no date.
const row = (byCity.denver as SlimFile).p[0] as unknown[]
const legacy = { ...(byCity.denver as SlimFile), p: [row.slice(0, 20)] } as SlimFile
assert.equal(expandCatalog(legacy).places[0]?.addedOn, undefined)

// Denver and Chicago were added together on launch day, so they are "new" until a week passes.
const denver = expandCatalog(byCity.denver as SlimFile).places
assert.equal(newThisWeek(denver, '2026-12-14').mode, 'week')
assert.equal(newThisWeek(denver, '2026-12-21').mode, 'recent')
assert.ok(newThisWeek(denver, '2027-03-01').places.length > 0, 'never empty')

console.log('new-this-week ok')
