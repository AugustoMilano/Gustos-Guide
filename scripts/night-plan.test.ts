import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { expandCatalog } from '../src/content/expand-catalog.ts'
import { isRestaurant } from '../src/lib/restaurant.ts'
import { sanitizePlanIntent } from '../functions/api/plan-night.ts'
import {
  acceptNightIntent,
  DATE_NIGHT_PROMPT,
  EASTSIDE_NIGHT_PROMPT,
  dayPartAt,
  nightExamples,
  nightPlaceholder,
  parseNightQuery,
  planNavLabel,
  planNight,
  planTitle,
  sanitizeNightStops,
  selectIntent,
} from '../src/lib/night-plan.ts'
import { decodeNightStops, encodeNightStops, nightSharePath, planFromSharedStops, readNightShare } from '../src/lib/night-share.ts'
import type { GuideSummary, SlimPlace } from '../src/types.ts'

const catalog = expandCatalog(JSON.parse(readFileSync(new URL('../src/content/slim-catalog.json', import.meta.url), 'utf8')))
const places = catalog.places
const guides = catalog.guides as GuideSummary[]

function names(city: 'seattle' | 'eastside', query: string, scoreOf?: (id: string) => number | null) {
  const result = planNight(query, city, places, guides, scoreOf)
  return result
}

test('seattle date night is drinks, then dinner, then ice cream within a short walk', () => {
  const result = names('seattle', DATE_NIGHT_PROMPT)
  assert.equal(result.mode, 'itinerary')
  assert.deepEqual(result.picks.map((pick) => pick.role), ['drinks', 'meal', 'dessert'])
  assert.deepEqual(result.picks.map((pick) => pick.label), ['Drinks', 'Dinner', 'Ice cream'])
  assert.equal(result.picks.length, 3)
  assert.equal(result.legs.length, 2)
  for (const pick of result.picks) assert.equal(pick.place.city ?? 'seattle', 'seattle')
  assert.equal(result.picks[0].place.id === 'alibi-room', false)
  assert.match(result.picks[0].place.placeType, /bar|pub|lounge/i)
  assert.equal(isRestaurant(result.picks[1].place), true)
  assert.match(`${result.picks[2].place.cuisine.join(' ')} ${result.picks[2].place.placeType}`, /ice cream|gelato/i)
  for (const leg of result.legs) {
    assert.ok(leg.miles < 0.8, `${leg.label} is too far`)
    assert.match(leg.label, /min walk/)
  }
  for (const pick of result.picks) assert.match(pick.why, /Listed on|from the guide/)
  console.log('seattle', result.picks.map((pick) => `${pick.label}: ${pick.place.name} (${pick.place.neighborhood})`).join(' → '), result.legs.map((leg) => leg.label).join(' | '))
})

test('cozy ramen near Capitol Hill under $$ stays in that neighborhood and price', () => {
  const result = names('seattle', 'cozy ramen near Capitol Hill under $$')
  assert.equal(result.mode, 'list')
  assert.ok(result.picks.length >= 2)
  for (const pick of result.picks) {
    assert.match(pick.place.neighborhood, /Capitol Hill/)
    assert.ok((pick.place.price ?? 99) <= 2)
    assert.match(`${pick.place.name} ${pick.place.cuisine.join(' ')}`, /ramen/i)
    assert.equal(pick.place.city ?? 'seattle', 'seattle')
  }
  console.log('ramen', result.picks.map((pick) => pick.place.name).join(', '))
})

test('owner score lifts a Capitol Hill ramen shop to the front', () => {
  const plain = names('seattle', 'cozy ramen near Capitol Hill under $$')
  const target = plain.picks[plain.picks.length - 1]?.place.id
  assert.ok(target)
  const scored = names('seattle', 'cozy ramen near Capitol Hill under $$', (id) => (id === target ? 9.5 : null))
  assert.equal(scored.picks[0].place.id, target)
  assert.match(scored.picks[0].why, /9\.5/)
})

test('Alibi Room is left out of cheap eats even if its price is $', () => {
  const alibi = places.find((place) => place.id === 'alibi-room')
  assert.ok(alibi)
  const priced = { ...alibi, price: 1 } as SlimPlace
  const pool = places.filter((place) => place.id !== 'alibi-room').concat(priced)
  const result = planNight('cheap eats', 'seattle', pool, guides)
  assert.ok(result.picks.length > 0)
  assert.equal(result.picks.some((pick) => pick.place.id === 'alibi-room'), false)
  for (const pick of result.picks) assert.equal(pick.place.price, 1)
})

test('eastside date-night ice cream is honest and stays on the Eastside', () => {
  const result = names('eastside', DATE_NIGHT_PROMPT)
  assert.ok(result.gaps.some((gap) => /ice cream or gelato/i.test(gap)))
  for (const pick of result.picks) {
    assert.equal(pick.place.city, 'eastside')
    assert.doesNotMatch(`${pick.place.cuisine.join(' ')} ${pick.place.name}`, /ice cream|gelato/i)
  }
  console.log('eastside ice', result.summary, result.gaps.join(' '))
})

test('eastside Bellevue night is drinks, dinner, and a bakery within a walk', () => {
  const result = names('eastside', EASTSIDE_NIGHT_PROMPT)
  assert.equal(result.mode, 'itinerary')
  assert.deepEqual(result.picks.map((pick) => pick.role), ['drinks', 'meal', 'dessert'])
  assert.equal(result.picks[2].label, 'Bakery')
  for (const pick of result.picks) {
    assert.equal(pick.place.city, 'eastside')
    assert.match(pick.place.neighborhood, /Bellevue/i)
  }
  for (const leg of result.legs) assert.ok(leg.miles < 2, leg.label)
  console.log('eastside', result.picks.map((pick) => `${pick.label}: ${pick.place.name} (${pick.place.neighborhood}) ${pick.why}`).join(' → '))
  console.log(result.legs.map((leg) => leg.label).join(' | '))
})

test('a city only contributes its own places', () => {
  const result = names('seattle', 'pizza')
  assert.ok(result.picks.length > 0)
  for (const pick of result.picks) assert.equal(pick.place.city ?? 'seattle', 'seattle')
})

test('an unmatched craving says so', () => {
  const result = names('seattle', 'martian brine tartare')
  assert.equal(result.picks.length, 0)
  assert.match(result.summary, /Nothing in Seattle fits/)
})

test('a model parse cannot drop a stop or invent a neighborhood', () => {
  const local = parseNightQuery(DATE_NIGHT_PROMPT, places.filter((place) => (place.city ?? 'seattle') === 'seattle'))
  assert.deepEqual(local.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  const dropped = acceptNightIntent({ mode: 'list', stops: [{ role: 'meal', label: 'Dinner', kinds: [], cuisines: [] }] }, DATE_NIGHT_PROMPT, places)
  assert.ok(dropped)
  const picked = selectIntent(local, dropped)
  assert.equal(picked.usedModel, false)
  assert.deepEqual(picked.intent.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  const invented = acceptNightIntent(
    { stops: [{ role: 'meal', kinds: [], cuisines: ['ramen'], neighborhood: 'Narnia' }], neighborhood: 'Narnia' },
    'ramen near Capitol Hill',
    places,
  )
  assert.equal(invented?.neighborhood, undefined)
  assert.deepEqual(invented?.stops[0]?.cuisines, ['ramen'])
})

export const SHORT_DATE_PROMPT = 'first date, drinks before dinner, then ice cream near the restaurant'

test('the short first-date prompt is drinks, dinner, then ice cream, not a second meal', () => {
  const seattle = places.filter((place) => (place.city ?? 'seattle') === 'seattle')
  const parsed = parseNightQuery(SHORT_DATE_PROMPT, seattle)
  assert.deepEqual(parsed.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  assert.deepEqual(parsed.stops.map((stop) => stop.label), ['Drinks', 'Dinner', 'Ice cream'])
  const result = names('seattle', SHORT_DATE_PROMPT)
  assert.equal(result.mode, 'itinerary')
  assert.deepEqual(result.picks.map((pick) => pick.role), ['drinks', 'meal', 'dessert'])
  assert.deepEqual(result.picks.map((pick) => pick.label), ['Drinks', 'Dinner', 'Ice cream'])
  assert.equal(result.picks.length, 3)
  assert.equal(isRestaurant(result.picks[1].place), true)
  assert.match(`${result.picks[2].place.cuisine.join(' ')} ${result.picks[2].place.placeType}`, /ice cream|gelato/i)
  console.log('short prompt', result.picks.map((pick) => `${pick.label}: ${pick.place.name}`).join(' → '))
})

test('a model parse cannot add a second meal when the sentence already has one', () => {
  const seattle = places.filter((place) => (place.city ?? 'seattle') === 'seattle')
  const local = parseNightQuery(SHORT_DATE_PROMPT, seattle)
  const extra = acceptNightIntent({
    mode: 'itinerary',
    vibe: ['date'],
    stops: [
      { role: 'drinks', label: 'Drinks', kinds: ['cocktail'], cuisines: [] },
      { role: 'meal', label: 'Dinner', kinds: [], cuisines: [] },
      { role: 'dessert', label: 'Ice Cream', kinds: ['ice-cream'], cuisines: [] },
      { role: 'meal', label: 'Dinner', kinds: [], cuisines: [] },
    ],
  }, SHORT_DATE_PROMPT, seattle)
  assert.ok(extra)
  assert.deepEqual(extra.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  const picked = selectIntent(local, extra)
  assert.deepEqual(picked.intent.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  const fromServer = sanitizePlanIntent({
    mode: 'itinerary',
    stops: [
      { role: 'drinks', label: 'Drinks', kinds: ['cocktail'], cuisines: [] },
      { role: 'meal', label: 'Dinner', kinds: [], cuisines: [] },
      { role: 'dessert', label: 'Ice Cream', kinds: ['ice-cream'], cuisines: [] },
      { role: 'meal', label: 'Dinner', kinds: [], cuisines: [] },
    ],
  }) as { stops: { role: string }[] }
  assert.deepEqual(fromServer.stops.map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
  assert.deepEqual(sanitizeNightStops(local.stops.concat({ role: 'meal', label: 'Dinner', kinds: [], cuisines: [] })).map((stop) => stop.role), ['drinks', 'meal', 'dessert'])
})

test('titles and examples follow the visitor clock, but brunch at 10 PM stays brunch', () => {
  const morning = new Date(2026, 10, 11, 9, 0, 0)
  const eleven = new Date(2026, 10, 11, 11, 0, 0)
  const lateAfternoon = new Date(2026, 10, 11, 16, 59, 0)
  const evening = new Date(2026, 10, 11, 17, 0, 0)
  const tenPm = new Date(2026, 10, 11, 22, 0, 0)
  assert.equal(dayPartAt(morning), 'morning')
  assert.equal(dayPartAt(eleven), 'afternoon')
  assert.equal(dayPartAt(lateAfternoon), 'afternoon')
  assert.equal(dayPartAt(evening), 'night')
  assert.equal(dayPartAt(tenPm), 'night')
  assert.equal(planTitle(morning), 'Plan my morning')
  assert.equal(planTitle(eleven), 'Plan my afternoon')
  assert.equal(planTitle(evening), 'Plan my night')
  assert.equal(planNavLabel(morning), 'Morning')
  assert.equal(planNavLabel(eleven), 'Afternoon')
  assert.equal(planNavLabel(evening), 'Night')
  assert.match(nightPlaceholder(morning), /brunch/i)
  assert.match(nightPlaceholder(eleven), /lunch/i)
  assert.match(nightPlaceholder(evening), /dinner/i)
  assert.ok(nightExamples('seattle', morning).some((row) => /brunch|breakfast/i.test(row.label)))
  assert.ok(nightExamples('seattle', evening).some((row) => /date night/i.test(row.label)))
  const result = planNight('brunch tomorrow', 'seattle', places, guides, () => null, tenPm)
  assert.ok(result.picks.length > 0)
  for (const pick of result.picks) assert.equal(pick.label, 'Brunch')
  assert.doesNotMatch(result.summary, /dinner/i)
})

test('a shared night URL restores the same ordered stops', () => {
  const planned = planNight(DATE_NIGHT_PROMPT, 'seattle', places, guides)
  const ids = planned.picks.map((pick) => pick.place.id)
  const path = nightSharePath('seattle', DATE_NIGHT_PROMPT, ids, planned.mode === 'itinerary' ? 'itinerary' : 'list')
  const parsed = readNightShare(path.slice(path.indexOf('?')))
  assert.deepEqual(decodeNightStops(encodeNightStops(ids)), ids)
  const restored = planFromSharedStops(parsed.stops, 'seattle', places, parsed.q, parsed.mode)
  assert.ok(restored)
  assert.deepEqual(restored?.picks.map((pick) => pick.place.id), ids)
  assert.equal(restored?.mode, planned.mode)
})
