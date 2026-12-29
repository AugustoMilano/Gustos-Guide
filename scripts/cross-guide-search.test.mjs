import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createServer } from 'vite'
import { expandCatalog } from '../src/content/expand-catalog.ts'

const CITIES = [
  'seattle', 'eastside', 'bainbridge',
  'la', 'santamonica', 'beverlyhills', 'malibu',
  'sf', 'eastbay', 'peninsula', 'northbay',
  'boston', 'cambridge',
  'portland',
]

function loadCity(city) {
  const file = JSON.parse(readFileSync(new URL(`../src/content/slim-city-${city}.json`, import.meta.url), 'utf8'))
  return expandCatalog(file)
}

const places = []
const guides = []
for (const city of CITIES) {
  const loaded = loadCity(city)
  places.push(...loaded.places)
  guides.push(...loaded.guides)
}

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { smartSearch } = await vite.ssrLoadModule('/src/lib/smart-search.ts')

function siblingPlace(query, current, name, city) {
  const found = smartSearch(query, current, places, guides)
  const group = found.siblings.find((item) => item.city === city)
  assert.ok(group, `${current} search for ${query} should include ${city}`)
  const hit = group.places.find((item) => item.title === name)
  assert.ok(hit, `${name} should appear under ${city}`)
  assert.match(hit.href, new RegExp(`/${city}/place/`))
  assert.match(hit.detail, new RegExp(group.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  return { found, hit }
}

test('searching Paparepas from Seattle finds the Eastside place and opens Eastside', () => {
  const seattleOnly = places.filter((place) => (place.city ?? 'seattle') === 'seattle')
  assert.equal(seattleOnly.some((place) => place.name === 'Paparepas'), false)
  const { found, hit } = siblingPlace('Paparepas', 'seattle', 'Paparepas', 'eastside')
  assert.equal(found.places.some((item) => item.title === 'Paparepas'), false)
  assert.equal(hit.href.includes('/eastside/place/paparepas'), true)
  assert.equal(found.siblings.some((group) => group.city === 'eastside' && group.label === 'Eastside'), true)
})

test('Seattle region search also reaches Bainbridge Island', () => {
  siblingPlace('Proper Fish', 'seattle', 'Proper Fish', 'bainbridge')
  siblingPlace('Paparepas', 'bainbridge', 'Paparepas', 'eastside')
})

test('Los Angeles region search covers Santa Monica, Beverly Hills, and Malibu', () => {
  siblingPlace('Venice Flake', 'la', 'Venice Flake', 'santamonica')
  siblingPlace('Il Pastaio', 'la', 'Il Pastaio', 'beverlyhills')
  siblingPlace('Malibu Farm Restaurant', 'santamonica', 'Malibu Farm Restaurant', 'malibu')
})

test('Bay Area search covers East Bay, Peninsula, and North Bay', () => {
  siblingPlace('Yogurt Park', 'sf', 'Yogurt Park', 'eastbay')
  siblingPlace("Barbara's Fishtrap", 'sf', "Barbara's Fishtrap", 'peninsula')
  siblingPlace('The Spinnaker', 'eastbay', 'The Spinnaker', 'northbay')
})

test('Boston search finds Cambridge places and keeps current-guide matches first', () => {
  const { found } = siblingPlace("Pammy's", 'boston', "Pammy's", 'cambridge')
  const cambridge = smartSearch("Pammy's", 'cambridge', places, guides)
  assert.equal(cambridge.places.some((item) => item.title === "Pammy's"), true)
  assert.equal(found.places.some((item) => item.title === "Pammy's"), false)
})

test('single-guide cities do not pull sibling or other-region catalogs', () => {
  const portland = smartSearch('Paparepas', 'portland', places, guides)
  assert.equal(portland.siblings.length, 0)
  assert.equal(portland.places.some((item) => item.title === 'Paparepas'), false)
  const canlis = smartSearch('Canlis', 'seattle', places, guides)
  assert.equal(canlis.places.some((item) => item.title === 'Canlis'), true)
  assert.equal(canlis.places[0]?.href.includes('/seattle/place/'), true)
})

test('sibling results still show when the current guide has no matches', () => {
  const found = smartSearch('Paparepas', 'seattle', places, guides)
  assert.equal(found.places.length, 0)
  assert.ok(found.siblings.some((group) => group.places.some((item) => item.title === 'Paparepas')))
})

test.after(async () => {
  await vite.close()
})
