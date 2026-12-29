import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const content = join(root, 'src/content')
const SEP = '\u001f'

function read(name) {
  return JSON.parse(readFileSync(join(content, name), 'utf8'))
}

function joinList(values) {
  const list = values ?? []
  for (const value of list) {
    if (String(value).includes(SEP)) throw new Error(`separator in ${value}`)
  }
  return list.join(SEP)
}

function photoCode(photo) {
  if (!photo?.source) return ''
  const flag = { gusto: 'g', wikimedia: 'w', flickr: 'f', illustration: 'i', foursquare: 'q' }[photo.source]
  if (!flag) throw new Error(`photo source ${photo.source}`)
  const url = photo.url || ''
  if (url.includes(SEP)) throw new Error('separator in photo url')
  return url ? `${flag}${SEP}${url}` : flag
}

function periodCode(periods) {
  return (periods ?? []).map((period) => {
    let mask = 0
    for (const day of period.days ?? []) {
      if (day < 0 || day > 6) throw new Error(`day ${day}`)
      mask |= 1 << day
    }
    return [mask, period.start, period.end]
  })
}

function placeRow(place) {
  const rating = place.publicRating?.source === 'Yelp' ? [place.publicRating.value, place.publicRating.count || 0] : 0
  for (const field of [place.id, place.name, place.neighborhood, place.address, place.oneLiner, place.website, place.phone, place.yelpSlug]) {
    if (field && String(field).includes(SEP)) throw new Error(`separator in ${place.id}`)
  }
  return [
    place.id,
    place.name || '',
    place.neighborhood || '',
    place.city || '',
    joinList(place.cuisine),
    place.placeType || '',
    place.price || 0,
    place.oneLiner || '',
    joinList(place.perfectFor),
    periodCode(place.periods),
    place.lat,
    place.lng,
    place.closesOn ? place.closesOn : place.closed ? 1 : 0,
    joinList(place.guideSlugs),
    photoCode(place.photo || place.photos?.[0]),
    place.address || '',
    place.website || '',
    place.phone || '',
    place.yelpSlug || '',
    rating,
    place.addedOn || '',
  ]
}

/** Same rule as src/lib/guide-members.ts: known places, once each. */
export function resolvedCount(entries, placeIds) {
  const seen = new Set()
  let count = 0
  for (const entry of entries ?? []) {
    const id = entry?.placeId
    if (!id || seen.has(id) || !placeIds.has(id)) continue
    seen.add(id)
    count += 1
  }
  return count
}

function guideRow(guide) {
  return [
    guide.slug,
    guide.title,
    guide.dek || '',
    guide.group,
    guide.updatedAt,
    guide.ranked ? 1 : 0,
    guide.count,
    guide.city || '',
  ]
}

const CITY_ORDER = ['seattle', 'eastside', 'bainbridge', 'la', 'santamonica', 'beverlyhills', 'malibu', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'vancouver', 'portland', 'nyc', 'denver', 'chicago', 'nashville', 'boston', 'cambridge', 'pullman', 'moscow']

function cityOfPlace(row) {
  return row[3] || 'seattle'
}

function cityOfGuide(row) {
  return row[7] || 'seattle'
}

export function buildSlimParts() {
  const index = read('index.json')
  const eastside = read('eastside.json')
  const bainbridge = read('bainbridge.json')
  const la = read('la.json')
  const santamonica = read('santamonica.json')
  const beverlyhills = read('beverlyhills.json')
  const malibu = read('malibu.json')
  const sf = read('sf.json')
  const sd = read('sd.json')
  const added = ['vancouver.json', 'portland.json', 'nyc.json', 'denver.json', 'chicago.json', 'nashville.json', 'boston.json', 'cambridge.json', 'palouse.json'].map(read)
  const places = index.places.map(placeRow)
  for (const file of [eastside, bainbridge, la, santamonica, beverlyhills, malibu, sf, sd, ...added]) {
    for (const place of file.places) places.push(placeRow(place))
  }
  const placeIds = new Set(places.map((row) => row[0]))
  const seattleEntries = new Map(read('guides.json').map((guide) => [guide.slug, guide.entries]))
  const guides = index.guides.map((guide) => guideRow({ ...guide, count: resolvedCount(seattleEntries.get(guide.slug), placeIds) }))
  for (const file of [eastside, bainbridge, la, santamonica, beverlyhills, malibu, sf, sd, ...added]) {
    for (const guide of file.guides) guides.push(guideRow({ ...guide, count: resolvedCount(guide.entries, placeIds) }))
  }
  const sourceIds = [
    ...index.places.map((place) => place.id),
    ...eastside.places.map((place) => place.id),
    ...bainbridge.places.map((place) => place.id),
    ...la.places.map((place) => place.id),
    ...santamonica.places.map((place) => place.id),
    ...beverlyhills.places.map((place) => place.id),
    ...malibu.places.map((place) => place.id),
    ...sf.places.map((place) => place.id),
    ...sd.places.map((place) => place.id),
    ...added.flatMap((file) => file.places.map((place) => place.id)),
  ]
  const sourceGuides = [
    ...index.guides.map((guide) => guide.slug),
    ...eastside.guides.map((guide) => guide.slug),
    ...bainbridge.guides.map((guide) => guide.slug),
    ...la.guides.map((guide) => guide.slug),
    ...santamonica.guides.map((guide) => guide.slug),
    ...beverlyhills.guides.map((guide) => guide.slug),
    ...malibu.guides.map((guide) => guide.slug),
    ...sf.guides.map((guide) => guide.slug),
    ...sd.guides.map((guide) => guide.slug),
    ...added.flatMap((file) => file.guides.map((guide) => guide.slug)),
  ]
  if (places.map((row) => row[0]).join('\n') !== sourceIds.join('\n')) throw new Error('place order changed')
  if (guides.map((row) => row[0]).join('\n') !== sourceGuides.join('\n')) throw new Error('guide order changed')
  const combined = { u: index.updatedAt, h: index.hiddenCount, g: guides, p: places }
  const byCity = {}
  for (const id of CITY_ORDER) byCity[id] = { u: index.updatedAt, h: index.hiddenCount, g: [], p: [] }
  for (const row of places) {
    const id = cityOfPlace(row)
    if (!byCity[id]) throw new Error(`unknown place city ${id}`)
    byCity[id].p.push(row)
  }
  for (const row of guides) {
    const id = cityOfGuide(row)
    if (!byCity[id]) throw new Error(`unknown guide city ${id}`)
    byCity[id].g.push(row)
  }
  const summary = {
    u: index.updatedAt,
    h: index.hiddenCount,
    cities: CITY_ORDER.map((id) => ({ id, places: byCity[id].p.length, guides: byCity[id].g.length })),
  }
  return { combined, byCity, summary }
}

export function writeSlimCatalog() {
  const { combined, byCity, summary } = buildSlimParts()
  const out = join(content, 'slim-catalog.json')
  writeFileSync(out, JSON.stringify(combined))
  writeFileSync(join(content, 'slim-index.json'), JSON.stringify(summary))
  for (const [id, doc] of Object.entries(byCity)) writeFileSync(join(content, `slim-city-${id}.json`), JSON.stringify(doc))
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = writeSlimCatalog()
  console.log(`slim catalog ${out}`)
}
