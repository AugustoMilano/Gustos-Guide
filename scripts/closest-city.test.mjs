import assert from 'node:assert/strict'
import { closestCity, FAR_KM } from '../src/lib/near-me.ts'

const cities = [
  { city: 'seattle', places: [{ lat: 47.6062, lng: -122.3321 }] },
  { city: 'eastside', places: [{ lat: 47.6104, lng: -122.2007 }] },
  { city: 'sf', places: [{ lat: 37.7955, lng: -122.3937 }] },
  { city: 'eastbay', places: [{ lat: 37.8044, lng: -122.2712 }] },
  { city: 'peninsula', places: [{ lat: 37.4419, lng: -122.143 }] },
  { city: 'la', places: [{ lat: 34.0522, lng: -118.2437 }] },
]

assert.equal(closestCity({ lat: 47.6205, lng: -122.3493 }, cities)?.city, 'seattle')
assert.equal(closestCity({ lat: 47.6104, lng: -122.2007 }, cities)?.city, 'eastside')
assert.equal(closestCity({ lat: 37.7955, lng: -122.3937 }, cities)?.city, 'sf')
assert.equal(closestCity({ lat: 37.8044, lng: -122.2712 }, cities)?.city, 'eastbay')
assert.equal(closestCity({ lat: 34.0522, lng: -118.2437 }, cities)?.city, 'la')
assert.equal(closestCity({ lat: 41.8781, lng: -87.6298 }, cities), null)
assert.ok(FAR_KM === 80)
// A city with no places is skipped.
assert.equal(closestCity({ lat: 47.62, lng: -122.35 }, [{ city: 'seattle', places: [] }, { city: 'eastside', places: [{ lat: 47.6104, lng: -122.2007 }] }])?.city, 'eastside')
console.log('closest city ok')
