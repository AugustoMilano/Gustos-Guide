import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => JSON.parse(readFileSync(new URL(`../src/content/${name}`, import.meta.url), 'utf8'))
const la = read('la.json')
const santamonica = read('santamonica.json')
const beverlyhills = read('beverlyhills.json')
const malibu = read('malibu.json')
const boston = read('boston.json')
const cambridge = read('cambridge.json')

assert.equal(la.places.length, 81)
assert.equal(santamonica.places.length, 34)
assert.equal(beverlyhills.places.length, 14)
assert.equal(malibu.places.length, 6)
assert.equal(boston.places.length, 96)
assert.equal(cambridge.places.length, 6)

assert.equal(santamonica.places.filter((place) => place.neighborhood === 'Santa Monica').length, 22)
assert.equal(santamonica.places.filter((place) => place.neighborhood === 'Venice').length, 11)
assert.equal(santamonica.places.filter((place) => place.neighborhood === 'Marina del Rey').length, 1)
assert.ok(santamonica.places.every((place) => place.city === 'santamonica'))
assert.ok(beverlyhills.places.every((place) => place.city === 'beverlyhills' && place.neighborhood === 'Beverly Hills'))
assert.ok(malibu.places.every((place) => place.city === 'malibu' && place.neighborhood === 'Malibu'))
assert.ok(cambridge.places.every((place) => place.city === 'cambridge' && place.neighborhood === 'Cambridge & Somerville'))
assert.ok(la.places.every((place) => place.city === 'la'))
assert.ok(boston.places.every((place) => place.city === 'boston'))

const branding = JSON.stringify({
  guides: santamonica.guides.map((guide) => [guide.title, guide.dek, guide.intro]),
})
assert.equal(branding.includes('Marina del Rey'), false)

const city = readFileSync(new URL('../src/lib/city.ts', import.meta.url), 'utf8')
assert.match(city, /areas: \['la', 'santamonica', 'beverlyhills', 'malibu'\]/)
assert.match(city, /areas: \['seattle', 'eastside', 'bainbridge'\]/)
assert.match(city, /areas: \['boston', 'cambridge'\]/)
assert.match(city, /Downtown Pullman, College Hill, WSU Campus/)
assert.match(city, /Downtown Moscow, Main Street, U of I/)
console.log('city split ok')
