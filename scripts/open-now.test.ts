import assert from 'node:assert/strict'
import { CITY_ZONES, hasHours, isPlaceOpen, placeHoursPhrase, placeZone, zonedClock } from '../src/lib/hours.ts'

// Fixed instants (UTC). Dec 2026: Pacific is UTC-8, Eastern UTC-5.
const TUE_10AM_PT = new Date('2026-12-01T18:00:00Z')
const SAT_11PM_PT = new Date('2026-12-06T07:00:00Z')
const SUN_3AM_PT = new Date('2026-12-06T11:00:00Z')
const SUN_1AM_PT = new Date('2026-12-06T09:00:00Z')

const lunch = { periods: [{ days: [1, 2, 3, 4, 5], start: 11 * 60, end: 15 * 60 }] }
const cafe = { periods: [{ days: [0, 1, 2, 3, 4, 5, 6], start: 7 * 60, end: 17 * 60 }] }
// Bar open Fri and Sat 6 PM to 2 AM, written as an overnight period.
const bar = { periods: [{ days: [5, 6], start: 18 * 60, end: 2 * 60 }] }
// The same hours split at midnight, as some sources publish them.
const barSplit = { periods: [{ days: [5, 6], start: 18 * 60, end: 1440 }, { days: [6, 0], start: 0, end: 2 * 60 }] }
const closedTue = { periods: [{ days: [0, 1, 3, 4, 5, 6], start: 9 * 60, end: 21 * 60 }] }
const noHours = { periods: [] }

// Every city has a zone, and each is the right one.
for (const city of ['seattle', 'eastside', 'bainbridge', 'la', 'santamonica', 'beverlyhills', 'malibu', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'portland', 'pullman', 'moscow']) {
  assert.equal(placeZone(city), 'America/Los_Angeles', city)
}
assert.equal(placeZone('vancouver'), 'America/Vancouver')
assert.equal(placeZone('nyc'), 'America/New_York')
assert.equal(placeZone(undefined), 'America/Los_Angeles')
assert.equal(placeZone('denver'), 'America/Denver')
assert.equal(placeZone('chicago'), 'America/Chicago')
assert.equal(placeZone('nashville'), 'America/Chicago')
assert.equal(placeZone('boston'), 'America/New_York')
assert.equal(placeZone('cambridge'), 'America/New_York')
assert.equal(Object.keys(CITY_ZONES).length, 22)

assert.deepEqual(zonedClock('America/Los_Angeles', TUE_10AM_PT), { day: 2, mins: 600 })
assert.deepEqual(zonedClock('America/New_York', TUE_10AM_PT), { day: 2, mins: 780 })
assert.deepEqual(zonedClock('America/Los_Angeles', SUN_3AM_PT), { day: 0, mins: 180 })

// Tue 10 AM: the cafe is open, lunch has not opened, the bar is closed, the Tuesday-closed place is shut.
assert.equal(isPlaceOpen(cafe, TUE_10AM_PT, 'seattle'), true)
assert.equal(isPlaceOpen(lunch, TUE_10AM_PT, 'seattle'), false)
assert.equal(isPlaceOpen(bar, TUE_10AM_PT, 'seattle'), false)
assert.equal(isPlaceOpen(closedTue, TUE_10AM_PT, 'seattle'), false)
assert.equal(placeHoursPhrase(lunch, TUE_10AM_PT, 'seattle'), 'Closed · opens 11am')
assert.equal(placeHoursPhrase(closedTue, TUE_10AM_PT, 'seattle'), 'Closed · opens Wed 9am')

// The same instant is 1 PM in New York and Boston: a lunch spot is open there, not on Pacific time.
assert.equal(isPlaceOpen({ ...lunch, city: 'nyc' }, TUE_10AM_PT), true)
assert.equal(isPlaceOpen(lunch, TUE_10AM_PT, 'nyc'), true)
assert.equal(isPlaceOpen({ ...lunch, city: 'boston' }, TUE_10AM_PT), true)
assert.equal(isPlaceOpen(lunch, TUE_10AM_PT, 'boston'), true)
// A row's own city wins over the page's.
assert.equal(isPlaceOpen({ ...lunch, city: 'seattle' }, TUE_10AM_PT, 'nyc'), false)

// Sat 11 PM: the bar is open until 2 AM in both shapes; the cafe is closed.
assert.equal(isPlaceOpen(bar, SAT_11PM_PT, 'seattle'), true)
assert.equal(isPlaceOpen(barSplit, SAT_11PM_PT, 'seattle'), true)
assert.equal(placeHoursPhrase(bar, SAT_11PM_PT, 'seattle'), 'Open now · until 2am')
assert.equal(isPlaceOpen(cafe, SAT_11PM_PT, 'seattle'), false)

// Sun 1 AM: still Saturday night at the bar. Sun 3 AM: everything here is closed.
assert.equal(isPlaceOpen(bar, SUN_1AM_PT, 'seattle'), true)
assert.equal(isPlaceOpen(barSplit, SUN_1AM_PT, 'seattle'), true)
for (const place of [bar, barSplit, cafe, lunch, closedTue]) assert.equal(isPlaceOpen(place, SUN_3AM_PT, 'seattle'), false)
assert.equal(placeHoursPhrase(cafe, SUN_3AM_PT, 'seattle'), 'Closed · opens 7am')

// Unknown hours: never open, and never given a "Closed" label either.
assert.equal(hasHours(noHours), false)
assert.equal(hasHours({}), false)
assert.equal(isPlaceOpen(noHours, TUE_10AM_PT, 'seattle'), false)
assert.equal(placeHoursPhrase(noHours, TUE_10AM_PT, 'seattle'), null)
assert.equal(placeHoursPhrase({}, TUE_10AM_PT, 'seattle'), null)

console.log('open-now ok')
