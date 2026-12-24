import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { areaFitsCity, shownPlaceCount, usableArea, usableCamera } from '../src/lib/explore-area.ts'
import { FAR_KM, isFarFromCity, nearestKm, shouldFocusNearMe } from '../src/lib/near-me.ts'

const seattlePlaces = [
  { lat: 47.6062, lng: -122.3321 },
  { lat: 47.623, lng: -122.321 },
  { lat: 47.6353715, lng: -122.2790142 },
]
const eastsidePlaces = [
  { lat: 47.6101, lng: -122.2015 },
  { lat: 47.6738115, lng: -122.1231437 },
  { lat: 47.6636505, lng: -122.1054223 },
]
const redmond = { lat: 47.673988, lng: -122.121513 }
const capitolHill = { lat: 47.623, lng: -122.321 }
const seattleViewport = { south: 47.5, north: 47.72, west: -122.42, east: -122.28 }
const eastsideViewport = { south: 47.58, north: 47.72, west: -122.24, east: -122.05 }

test('Redmond is within FAR_KM of Seattle so Near me can still sort, but the map must not fly there', () => {
  const km = nearestKm(redmond, seattlePlaces)
  assert.ok(km != null && km < FAR_KM)
  assert.equal(isFarFromCity(redmond, seattlePlaces), false)
  assert.equal(shouldFocusNearMe(redmond, seattlePlaces), false)
  assert.equal(shouldFocusNearMe(redmond, eastsidePlaces), true)
})

test('Near me still focuses the map when the reader is among the active city pins', () => {
  assert.equal(shouldFocusNearMe(capitolHill, seattlePlaces), true)
  assert.equal(shouldFocusNearMe(capitolHill, eastsidePlaces), false)
  assert.equal(shouldFocusNearMe(redmond, []), false)
})

test('a Seattle viewport does not fit Eastside pins, and a pinned card is counted', () => {
  assert.equal(areaFitsCity(seattleViewport, eastsidePlaces), false)
  assert.equal(areaFitsCity(eastsideViewport, eastsidePlaces), true)
  assert.equal(usableArea(seattleViewport, eastsidePlaces), null)
  assert.deepEqual(usableArea(eastsideViewport, eastsidePlaces), eastsideViewport)
  // Header used to read "0 places" while the Postdoc Brewing card was still on screen.
  assert.equal(shownPlaceCount(0, true, false), 1)
  assert.equal(shownPlaceCount(0, false, false), 0)
  assert.equal(shownPlaceCount(12, true, true), 12)
})

test('a saved Redmond camera does not reopen the Seattle map', () => {
  const redmondCamera = { lat: redmond.lat, lng: redmond.lng, zoom: 14 }
  const seattleCamera = { lat: capitolHill.lat, lng: capitolHill.lng, zoom: 13 }
  assert.equal(usableCamera(redmondCamera, seattlePlaces, shouldFocusNearMe), null)
  assert.deepEqual(usableCamera(seattleCamera, seattlePlaces, shouldFocusNearMe), seattleCamera)
  assert.deepEqual(usableCamera(redmondCamera, eastsidePlaces, shouldFocusNearMe), redmondCamera)
  assert.equal(usableCamera(redmondCamera, [], shouldFocusNearMe), null)
  assert.equal(usableCamera(seattleCamera, [], shouldFocusNearMe), null)
})

test('explore map sources keep the four mobile fixes wired', () => {
  const explore = readFileSync(new URL('../src/pages/ExplorePage.tsx', import.meta.url), 'utf8')
  const guideMap = readFileSync(new URL('../src/components/GuideMap.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
  assert.match(explore, /shouldFocusNearMe\(near, places\)/)
  assert.match(explore, /focus=\{near && shouldFocusNearMe\(near, places\)/)
  assert.match(explore, /if \(phoneSheet\) setDetent\('peek'\)/)
  assert.doesNotMatch(explore, /onSelect=\{\(id\) => \{[\s\S]*setDetent\('half'\)/)
  assert.match(explore, /countPlaces\(shownCount\)/)
  assert.match(explore, /usableArea\(next\?\.area \?\? null, places\)/)
  assert.match(explore, /camera=\{usableCamera\(openedAt\.current, places, shouldFocusNearMe\)\}/)
  assert.match(guideMap, /autoPanPaddingBottomRight/)
  assert.match(guideMap, /popBox\.height > bottomLimit - topLimit/)
  assert.match(guideMap, /if \(!cameraApplied\.current\) cameraRef\.current = camera \?\? null/)
  assert.match(guideMap, /if \(holdRef\.current\) \{[\s\S]*cameraApplied\.current = true/)
  assert.match(guideMap, /CITY_CENTER\[city \?\? ''\] \?\? CITY_CENTER\.seattle/)
  assert.match(css, /@media \(max-width: 767px\) \{[\s\S]*\.explore-map \.search-area \{[\s\S]*top: 12px;[\s\S]*bottom: auto;/)
  assert.match(css, /\.explore-map:has\(\.map-legend\) \.search-area \{ top: 52px; \}/)
  assert.match(css, /\.explore-map \.map-legend \{[\s\S]*position: absolute;[\s\S]*top: 10px;/)
  assert.match(css, /@media \(min-width: 768px\) \{[\s\S]*\.search-area \{[\s\S]*bottom: 24px;/)
})
