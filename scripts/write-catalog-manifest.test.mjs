import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DETAIL_URL_TEMPLATE,
  GUIDE_URL_TEMPLATE,
  SCHEMA_VERSION,
  SITE_ORIGIN,
  buildCatalogManifest,
  sha256Hex,
  writeCatalogManifest,
} from './write-catalog-manifest.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const NOW = new Date('2026-12-25T00:00:00.000Z')
let failed = 0

function check(name, fn) {
  try {
    fn()
    console.log(`ok ${name}`)
  } catch (error) {
    failed += 1
    console.error(`FAIL ${name}`)
    console.error(error)
  }
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex')
}

function writeJson(file, value) {
  const text = `${JSON.stringify(value)}\n`
  writeFileSync(file, text)
  return text
}

function fixtureDist({
  indexName = 'slim-index-testhash.json',
  cities = {
    seattle: { file: 'slim-city-seattle-aaa.json', places: 2, guides: 1 },
    la: { file: 'slim-city-la-bbb.json', places: 3, guides: 2 },
  },
  indexCities,
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'gusto-manifest-'))
  const assets = join(dir, 'assets')
  mkdirSync(assets)
  const indexDoc = {
    u: '2026-10-18',
    h: 0,
    cities: indexCities ?? Object.entries(cities).map(([id, city]) => ({ id, places: city.places, guides: city.guides })),
  }
  const indexText = writeJson(join(assets, indexName), indexDoc)
  const cityTexts = {}
  for (const [id, city] of Object.entries(cities)) {
    if (!city.file) continue
    const doc = {
      u: '2026-10-18',
      h: 0,
      p: Array.from({ length: city.places }, (_, i) => [`${id}-place-${i}`]),
      g: Array.from({ length: city.guides }, (_, i) => [`${id}-guide-${i}`]),
    }
    cityTexts[id] = writeJson(join(assets, city.file), doc)
  }
  return { dir, assets, indexName, indexText, cityTexts, cities }
}

check('sha256Hex is lowercase hex of the file bytes', () => {
  const payload = '{"hello":"catalog"}\n'
  assert.equal(sha256Hex(payload), sha256(payload))
  assert.match(sha256Hex(payload), /^[0-9a-f]{64}$/)
  assert.equal(sha256Hex(Buffer.from(payload)), sha256(payload))
})

check('manifest uses schema fields, absolute URLs, and hashes of built files', () => {
  const fixture = fixtureDist()
  try {
    const manifest = buildCatalogManifest(fixture.dir, NOW)
    assert.equal(manifest.schemaVersion, SCHEMA_VERSION)
    assert.equal(manifest.schemaVersion, 1)
    assert.equal(manifest.updatedAt, '2026-12-25T00:00:00.000Z')
    assert.equal(manifest.indexURL, `${SITE_ORIGIN}/assets/${fixture.indexName}`)
    assert.equal(manifest.indexSha256, sha256(fixture.indexText))
    assert.equal(manifest.detailURLTemplate, DETAIL_URL_TEMPLATE)
    assert.equal(manifest.guideURLTemplate, GUIDE_URL_TEMPLATE)
    assert.equal(manifest.detailURLTemplate, 'https://gustosguide.com/pd/{id}.json')
    assert.equal(manifest.guideURLTemplate, 'https://gustosguide.com/gd/{id}.json')
    assert.deepEqual(Object.keys(manifest.cities), ['la', 'seattle'])
    assert.deepEqual(manifest.cities.seattle, {
      url: `${SITE_ORIGIN}/assets/slim-city-seattle-aaa.json`,
      places: 2,
      guides: 1,
      sha256: sha256(fixture.cityTexts.seattle),
    })
    assert.deepEqual(manifest.cities.la, {
      url: `${SITE_ORIGIN}/assets/slim-city-la-bbb.json`,
      places: 3,
      guides: 2,
      sha256: sha256(fixture.cityTexts.la),
    })
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

check('city keys are sorted alphabetically even when the index is not', () => {
  const fixture = fixtureDist({
    cities: {
      seattle: { file: 'slim-city-seattle-aaa.json', places: 1, guides: 1 },
      boston: { file: 'slim-city-boston-ccc.json', places: 4, guides: 0 },
      nyc: { file: 'slim-city-nyc-ddd.json', places: 5, guides: 3 },
    },
    indexCities: [
      { id: 'seattle', places: 1, guides: 1 },
      { id: 'nyc', places: 5, guides: 3 },
      { id: 'boston', places: 4, guides: 0 },
    ],
  })
  try {
    const manifest = buildCatalogManifest(fixture.dir, NOW)
    assert.deepEqual(Object.keys(manifest.cities), ['boston', 'nyc', 'seattle'])
    const written = writeCatalogManifest(fixture.dir, NOW)
    const parsed = JSON.parse(readFileSync(written.out, 'utf8'))
    assert.deepEqual(Object.keys(parsed.cities), ['boston', 'nyc', 'seattle'])
    assert.deepEqual(Object.keys(parsed), [
      'schemaVersion',
      'updatedAt',
      'indexURL',
      'indexSha256',
      'detailURLTemplate',
      'guideURLTemplate',
      'cities',
    ])
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

check('missing slim-index fails with a clear error', () => {
  const fixture = fixtureDist()
  try {
    rmSync(join(fixture.assets, fixture.indexName))
    assert.throws(() => buildCatalogManifest(fixture.dir, NOW), /slim-index-\*\.json is missing/)
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

check('missing city file fails with a clear error', () => {
  const fixture = fixtureDist({
    cities: {
      seattle: { file: 'slim-city-seattle-aaa.json', places: 2, guides: 1 },
      la: { file: '', places: 3, guides: 2 },
    },
  })
  try {
    assert.throws(() => buildCatalogManifest(fixture.dir, NOW), /city la is missing its built slim-city-\*\.json/)
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

check('invalid counts fail the build', () => {
  const fixture = fixtureDist({
    indexCities: [{ id: 'seattle', places: -1, guides: 1 }],
    cities: {
      seattle: { file: 'slim-city-seattle-aaa.json', places: 2, guides: 1 },
    },
  })
  try {
    assert.throws(() => buildCatalogManifest(fixture.dir, NOW), /invalid counts/)
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

check('count mismatch between index and city file fails', () => {
  const fixture = fixtureDist({
    indexCities: [{ id: 'seattle', places: 9, guides: 1 }],
    cities: {
      seattle: { file: 'slim-city-seattle-aaa.json', places: 2, guides: 1 },
    },
  })
  try {
    assert.throws(() => buildCatalogManifest(fixture.dir, NOW), /counts do not match/)
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true })
  }
})

function globMatch(pattern, value) {
  const escaped = String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')
  return new RegExp(`^${escaped}$`).test(value)
}

function componentMatches(component, url) {
  if (component['/'] != null && !globMatch(component['/'], url.pathname)) return false
  if (component['#'] != null && !globMatch(component['#'], url.hash.replace(/^#/, ''))) return false
  return component['/'] != null || component['#'] != null
}

function universalLinkOpensApp(components, href) {
  const url = new URL(href)
  for (const component of components) {
    if (!componentMatches(component, url)) continue
    return !component.exclude
  }
  return false
}

check('apple-app-site-association is valid JSON with the production app ID', () => {
  const file = join(root, 'public/.well-known/apple-app-site-association')
  const parsed = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(typeof parsed, 'object')
  assert.ok(parsed.applinks)
  assert.ok(Array.isArray(parsed.applinks.details))
  assert.equal(parsed.applinks.details.length, 1)
  const detail = parsed.applinks.details[0]
  assert.deepEqual(detail.appIDs, ['AU6SYJCR94.com.gustosguide.app'])
  assert.ok(Array.isArray(detail.components))
  const paths = detail.components.map((component) => component['/'])
  assert.ok(paths.includes('/owner*'))
  assert.ok(paths.includes('/api/*'))
  assert.ok(paths.includes('/auth/*') || paths.includes('/auth/callback*'))
  assert.ok(paths.includes('/*') || paths.includes('*'))
  const owner = detail.components.find((component) => component['/'] === '/owner*' && !component['#'])
  const api = detail.components.find((component) => component['/'] === '/api/*')
  const auth = detail.components.find((component) => component['/'] === '/auth/*' || component['/'] === '/auth/callback*')
  assert.equal(owner.exclude, true)
  assert.equal(api.exclude, true)
  assert.equal(auth.exclude, true)
  const hashOwner = detail.components.filter((component) => component['#'] === '/owner*')
  assert.ok(hashOwner.length >= 1)
  for (const component of hashOwner) assert.equal(component.exclude, true)
  const firstAllow = detail.components.findIndex((component) => !component.exclude)
  const lastExclude = detail.components.reduce((last, component, index) => (component.exclude ? index : last), -1)
  assert.ok(firstAllow > lastExclude)
  const consumer = detail.components.find(
    (component) => (component['/'] === '/*' || component['/'] === '*') && !component.exclude && !component['#'],
  )
  assert.ok(consumer)
})

check('apple-app-site-association keeps /auth/callback and /#/owner in the browser', () => {
  const file = join(root, 'public/.well-known/apple-app-site-association')
  const components = JSON.parse(readFileSync(file, 'utf8')).applinks.details[0].components
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/auth/callback'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/auth/callback?code=abc'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/auth/callback/'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/owner'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/#/owner'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/#/owner/'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/api/plan-night'), false)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/'), true)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/place/canlis'), true)
  assert.equal(universalLinkOpensApp(components, 'https://gustosguide.com/#/seattle'), true)
})

if (failed) {
  console.error(`${failed} catalog-manifest test(s) failed`)
  process.exit(1)
}
console.log('catalog-manifest tests passed')
