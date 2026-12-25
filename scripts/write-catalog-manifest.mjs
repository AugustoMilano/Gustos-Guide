// Write dist/catalog-manifest.json after vite build so native clients can find
// the hashed slim catalog files, their SHA-256 fingerprints, and city counts.
// Runs after `vite build` (hashed filenames exist) and before stamp-sw.mjs.
// The service worker already treats /assets/* as cache-first hashed files and
// everything else as network-first, so /catalog-manifest.json needs no sw.js change.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SCHEMA_VERSION = 1
export const SITE_ORIGIN = 'https://gustosguide.com'
export const DETAIL_URL_TEMPLATE = `${SITE_ORIGIN}/pd/{id}.json`
export const GUIDE_URL_TEMPLATE = `${SITE_ORIGIN}/gd/{id}.json`

const INDEX_FILE_RE = /^slim-index-.+\.json$/
const CITY_FILE_RE = /^slim-city-([a-z]+)-.+\.json$/

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function fail(message) {
  throw new Error(`catalog-manifest: ${message}`)
}

function isNonNegativeInt(value) {
  return Number.isInteger(value) && value >= 0
}

function readJsonFile(file, label) {
  let text
  try {
    text = readFileSync(file)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    fail(`could not read ${label} (${reason})`)
  }
  try {
    return { bytes: text, json: JSON.parse(text.toString('utf8')) }
  } catch {
    fail(`${label} is not valid JSON`)
  }
}

function listAssetFiles(assetsDir) {
  if (!existsSync(assetsDir)) fail(`missing ${assetsDir}`)
  return readdirSync(assetsDir)
}

function uniqueMatch(files, predicate, missingMessage, duplicateMessage) {
  const matches = files.filter(predicate)
  if (matches.length === 0) fail(missingMessage)
  if (matches.length > 1) fail(`${duplicateMessage}: ${matches.sort().join(', ')}`)
  return matches[0]
}

function cityFileName(files, cityId) {
  return uniqueMatch(
    files,
    (name) => {
      const match = CITY_FILE_RE.exec(name)
      return Boolean(match && match[1] === cityId)
    },
    `city ${cityId} is missing its built slim-city-*.json`,
    `city ${cityId} has more than one slim-city-*.json`,
  )
}

function countsFromCityDoc(cityId, doc) {
  if (!doc || typeof doc !== 'object') fail(`city ${cityId} file is not an object`)
  if (!Array.isArray(doc.p)) fail(`city ${cityId} file is missing places array p`)
  if (!Array.isArray(doc.g)) fail(`city ${cityId} file is missing guides array g`)
  const places = doc.p.length
  const guides = doc.g.length
  if (!isNonNegativeInt(places) || !isNonNegativeInt(guides)) {
    fail(`city ${cityId} has invalid counts`)
  }
  return { places, guides }
}

function countsFromIndexCity(city) {
  if (!city || typeof city !== 'object') fail('index city entry is not an object')
  const cityId = city.id
  if (typeof cityId !== 'string' || !/^[a-z]+$/.test(cityId)) {
    fail(`index city id ${JSON.stringify(cityId)} is invalid`)
  }
  if (!isNonNegativeInt(city.places) || !isNonNegativeInt(city.guides)) {
    fail(`city ${cityId} has invalid counts in slim-index`)
  }
  return { cityId, places: city.places, guides: city.guides }
}

export function buildCatalogManifest(distDir, now = new Date()) {
  const assetsDir = join(distDir, 'assets')
  const files = listAssetFiles(assetsDir)
  const indexName = uniqueMatch(
    files,
    (name) => INDEX_FILE_RE.test(name),
    'slim-index-*.json is missing from dist/assets',
    'dist/assets has more than one slim-index-*.json',
  )
  const indexPath = join(assetsDir, indexName)
  const index = readJsonFile(indexPath, indexName)
  if (!index.json || typeof index.json !== 'object' || !Array.isArray(index.json.cities)) {
    fail(`${indexName} is missing a cities array`)
  }
  if (index.json.cities.length === 0) fail(`${indexName} lists no cities`)

  const seen = new Set()
  const cities = {}
  for (const entry of index.json.cities) {
    const { cityId, places: indexPlaces, guides: indexGuides } = countsFromIndexCity(entry)
    if (seen.has(cityId)) fail(`slim-index lists city ${cityId} more than once`)
    seen.add(cityId)
    const fileName = cityFileName(files, cityId)
    const cityPath = join(assetsDir, fileName)
    const cityFile = readJsonFile(cityPath, fileName)
    const counts = countsFromCityDoc(cityId, cityFile.json)
    if (counts.places !== indexPlaces || counts.guides !== indexGuides) {
      fail(
        `city ${cityId} counts do not match slim-index (index places ${indexPlaces} guides ${indexGuides}, file places ${counts.places} guides ${counts.guides})`,
      )
    }
    cities[cityId] = {
      url: `${SITE_ORIGIN}/assets/${fileName}`,
      places: counts.places,
      guides: counts.guides,
      sha256: sha256Hex(cityFile.bytes),
    }
  }

  const sortedCities = {}
  for (const cityId of Object.keys(cities).sort()) sortedCities[cityId] = cities[cityId]

  const updatedAt = now instanceof Date ? now.toISOString() : String(now)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(updatedAt)) {
    fail(`updatedAt ${JSON.stringify(updatedAt)} is not an ISO-8601 UTC timestamp`)
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt,
    indexURL: `${SITE_ORIGIN}/assets/${indexName}`,
    indexSha256: sha256Hex(index.bytes),
    detailURLTemplate: DETAIL_URL_TEMPLATE,
    guideURLTemplate: GUIDE_URL_TEMPLATE,
    cities: sortedCities,
  }
}

export function writeCatalogManifest(distDir = 'dist', now = new Date()) {
  const manifest = buildCatalogManifest(distDir, now)
  const out = join(distDir, 'catalog-manifest.json')
  writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`)
  return { out, manifest }
}

function isDirectRun() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(resolve(entry)).href
}

if (isDirectRun()) {
  try {
    const { out, manifest } = writeCatalogManifest()
    const cityCount = Object.keys(manifest.cities).length
    console.log(`catalog-manifest ${out} cities ${cityCount}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
