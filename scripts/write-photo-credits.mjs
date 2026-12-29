// Build /photo-credits from the catalog and city photos so the page cannot
// drift from the attributions the guide actually ships.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const AREA_TITLE = {
  seattle: 'Seattle',
  eastside: 'Seattle’s Eastside',
  bainbridge: 'Bainbridge Island',
  la: 'Los Angeles',
  santamonica: 'Santa Monica & Venice',
  beverlyhills: 'Beverly Hills',
  malibu: 'Malibu',
  sf: 'San Francisco',
  eastbay: 'The East Bay',
  peninsula: 'The Peninsula',
  northbay: 'The North Bay',
  sandiego: 'San Diego',
  vancouver: 'Vancouver',
  portland: 'Portland',
  nyc: 'New York',
  denver: 'Denver',
  chicago: 'Chicago',
  nashville: 'Nashville',
  boston: 'Boston',
  cambridge: 'Cambridge',
  pullman: 'Pullman, WA',
  moscow: 'Moscow, ID',
}

const AREA_ORDER = Object.keys(AREA_TITLE)

const CATALOG_FILES = [
  'src/content/index.json',
  'src/content/eastside.json',
  'src/content/bainbridge.json',
  'src/content/la.json',
  'src/content/santamonica.json',
  'src/content/beverlyhills.json',
  'src/content/malibu.json',
  'src/content/sf.json',
  'src/content/sd.json',
  'src/content/vancouver.json',
  'src/content/portland.json',
  'src/content/nyc.json',
  'src/content/denver.json',
  'src/content/chicago.json',
  'src/content/nashville.json',
  'src/content/boston.json',
  'src/content/cambridge.json',
  'src/content/palouse.json',
]

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function writeIfChanged(rel, next) {
  const path = join(root, rel)
  if (existsSync(path) && readFileSync(path, 'utf8') === next) return false
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, next)
  return true
}

function photosOf(place) {
  if (Array.isArray(place.photos) && place.photos.length) return place.photos
  return place.photo ? [place.photo] : []
}

function isHouseOrArt(photo) {
  const credit = photo.credit || ''
  return photo.source === 'gusto' || photo.source === 'illustration' || photo.isIllustration || credit === 'Photo by Gusto' || credit === 'Illustration'
}

function isThirdParty(photo) {
  if (!photo || typeof photo !== 'object') return false
  if (isHouseOrArt(photo)) return false
  return Boolean(photo.credit)
}

function cityOf(place, fallback) {
  return place.city && AREA_TITLE[place.city] ? place.city : fallback
}

function seattlePlaces(indexPlaces) {
  const full = JSON.parse(readFileSync(join(root, 'src/content/places.json'), 'utf8'))
  return indexPlaces.map((place) => {
    const record = full[place.id]
    if (!record) return place
    return {
      ...place,
      name: record.name || place.name,
      photo: record.photo || place.photo,
      photos: record.photos || place.photos,
    }
  })
}

function collect() {
  const cityPhotos = JSON.parse(readFileSync(join(root, 'src/content/city-photos.json'), 'utf8'))
  const byCity = new Map(AREA_ORDER.map((id) => [id, []]))
  let gusto = 0
  let illustration = 0
  const seen = new Set()

  for (const file of CATALOG_FILES) {
    const data = JSON.parse(readFileSync(join(root, file), 'utf8'))
    const fallback = file.endsWith('index.json') ? 'seattle' : file.endsWith('palouse.json') ? 'pullman' : file.endsWith('sd.json') ? 'sandiego' : file.replace(/^src\/content\//, '').replace(/\.json$/, '')
    const places = file.endsWith('index.json') ? seattlePlaces(data.places ?? []) : (data.places ?? [])
    for (const place of places) {
      const city = cityOf(place, fallback)
      if (!byCity.has(city)) byCity.set(city, [])
      for (const photo of photosOf(place)) {
        if (isHouseOrArt(photo)) {
          if (photo.source === 'gusto' || photo.credit === 'Photo by Gusto') gusto += 1
          else illustration += 1
          continue
        }
        if (!isThirdParty(photo)) continue
        const key = `${city}|${place.id}|${photo.credit}|${photo.creditUrl || ''}|${photo.url || ''}`
        if (seen.has(key)) continue
        seen.add(key)
        byCity.get(city).push({
          place: place.name,
          credit: photo.credit,
          creditUrl: photo.creditUrl || '',
          license: photo.license || '',
        })
      }
    }
  }

  for (const rows of byCity.values()) {
    rows.sort((a, b) => a.place.localeCompare(b.place) || a.credit.localeCompare(b.credit))
  }

  return { cityPhotos, byCity, gusto, illustration }
}

function creditLink(credit, url) {
  const label = escapeHtml(credit)
  if (!url) return label
  return `<a href="${escapeHtml(url)}">${label}</a>`
}

function page() {
  const { cityPhotos, byCity, gusto, illustration } = collect()
  const cityItems = AREA_ORDER.filter((id) => cityPhotos[id]).map((id) => {
    const photo = cityPhotos[id]
    return `      <li><a href="${escapeHtml(photo.sourceUrl)}">${escapeHtml(AREA_TITLE[id])}</a> · <a href="${escapeHtml(photo.sourceUrl)}">${escapeHtml(photo.author)}</a> · <a href="${escapeHtml(photo.licenseUrl)}" rel="license">${escapeHtml(photo.license)}</a></li>`
  }).join('\n')

  const sections = AREA_ORDER.map((id) => {
    const rows = byCity.get(id) ?? []
    if (!rows.length) return ''
    const items = rows.map((row) => {
      const license = row.license ? ` · ${escapeHtml(row.license)}` : ''
      return `      <li>${escapeHtml(row.place)} · ${creditLink(row.credit, row.creditUrl)}${license}</li>`
    }).join('\n')
    return `    <h2>${escapeHtml(AREA_TITLE[id])}</h2>\n    <ul>\n${items}\n    </ul>`
  }).filter(Boolean).join('\n')

  const houseBits = []
  if (gusto) houseBits.push(`${gusto} catalog photo${gusto === 1 ? '' : 's'} by Gusto`)
  if (illustration) houseBits.push(`${illustration} illustration${illustration === 1 ? '' : 's'}`)
  const house = houseBits.length
    ? `    <p>${houseBits.join(' and ')} stay with the place pages. This list is the third-party photographs.</p>`
    : '    <p>Photos by Gusto and illustrations stay with the place pages. This list is the third-party photographs.</p>'

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Photo credits · Gusto's Guide</title>
  <meta name="description" content="Photographers and licenses for pictures on Gusto’s Guide that are not Gusto’s own." />
  <link rel="canonical" href="https://gustosguide.com/photo-credits/" />
  <meta property="og:title" content="Photo credits · Gusto's Guide" />
  <meta property="og:description" content="Photographers and licenses for pictures on Gusto’s Guide that are not Gusto’s own." />
  <meta property="og:url" content="https://gustosguide.com/photo-credits/" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="https://gustosguide.com/og/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://gustosguide.com/og/og.png" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta name="color-scheme" content="light dark" />
  <style>
    :root { color-scheme: light dark; }
    body { margin: 0; background: #eee3d6; color: #181818; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif; line-height: 1.5; letter-spacing: -0.011em; }
    a { color: #141f4d; }
    header, main, footer { box-sizing: border-box; }
    header { background: #141f4d; color: #fffaf3; padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) 1rem max(1rem, env(safe-area-inset-left)); }
    header a { display: inline-flex; align-items: center; min-height: 44px; color: #fffaf3; font-size: 1.8rem; font-weight: 650; font-style: normal; letter-spacing: -0.03em; text-decoration: none; }
    footer a { display: inline-flex; align-items: center; min-height: 44px; }
    main { max-width: 40rem; margin: 0 auto; padding: 2rem max(1rem, env(safe-area-inset-right)) 3rem max(1rem, env(safe-area-inset-left)); }
    h1 { font-size: clamp(2.6rem, 8vw, 4rem); font-weight: 600; font-style: normal; letter-spacing: -0.022em; line-height: 1.12; margin: 0.4rem 0 1.2rem; }
    h2 { font-size: 1.35rem; font-weight: 650; letter-spacing: -0.02em; margin: 1.8rem 0 0.6rem; }
    p { font-size: 1.05rem; line-height: 1.55; margin: 0 0 1rem; }
    ul { margin: 0 0 1rem; padding: 0; list-style: none; }
    li { padding: 0.35rem 0; border-bottom: 1px solid rgb(24 24 24 / 10%); }
    footer { border-top: 1px solid rgb(24 24 24 / 15%); padding: 1rem max(1rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left)); font-size: 0.9rem; }
    @media (prefers-color-scheme: dark) {
      body { background: #12100e; color: #f4efe8; }
      a { color: #f4efe8; }
      li { border-bottom-color: rgb(244 239 232 / 12%); }
      footer { border-top-color: rgb(244 239 232 / 16%); }
    }
  </style>
</head>
<body>
  <header><a href="/">Gusto's Guide</a></header>
  <main id="main">
    <h1>Photo credits</h1>
    <p>City pictures and place photographs that are not Gusto’s own, with the photographer and license from the catalog.</p>
${house}
    <h2>City pictures</h2>
    <ul>
${cityItems}
    </ul>
${sections}
  </main>
  <footer><a href="/">Back to the guide</a></footer>
  <script src="/legal.js" defer></script>
</body>
</html>
`
}

const html = page()
const changed = writeIfChanged('public/photo-credits/index.html', html)
console.log(`photo-credits ${changed ? 'wrote' : 'unchanged'}`)
