import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => JSON.parse(readFileSync(new URL(`../src/content/${name}`, import.meta.url), 'utf8'))
const catalog = read('bainbridge.json')
const hidden = read('hidden.json')
const city = readFileSync(new URL('../src/lib/city.ts', import.meta.url), 'utf8')

const ids = ['proper-fish', 'coquette-bake-shop', 'blackbird-bakery', 'hi-life', 'bainbridge-vineyards', 'ba-sa-restaurant']
assert.equal(catalog.places.length, 6)
assert.deepEqual(catalog.places.map((place) => place.id), ids)
assert.ok(catalog.places.every((place) => place.city === 'bainbridge'))
assert.ok(catalog.places.every((place) => place.gustoScore === null))
assert.ok(catalog.places.filter((place) => place.id !== 'hi-life').every((place) => (place.photos ?? []).every((photo) => photo.isIllustration)))
assert.deepEqual(catalog.places.find((place) => place.id === 'hi-life')?.photos, [
  {
    source: 'gusto',
    url: '/photos/hi-life-gusto-1.jpg',
    alt: 'Salmon poke bowl with masago, seaweed salad, pickled ginger and spinach at Hi Life',
    credit: 'Photo by Gusto',
  },
])
assert.equal(catalog.places.find((place) => place.id === 'bainbridge-vineyards')?.publicRating?.source, 'Yelp')
assert.equal(catalog.places.find((place) => place.id === 'bainbridge-vineyards')?.publicRating?.value, 4.2)
for (const id of ids) {
  assert.equal(hidden.some((row) => row.id === id), false, `${id} still hidden`)
}
assert.match(city, /areas: \['seattle', 'eastside', 'bainbridge'\]/)
assert.match(city, /name: 'Bainbridge Island'/)
console.log('bainbridge ok')
