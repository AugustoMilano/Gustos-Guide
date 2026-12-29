// index.html ships a static copy of the landing (city picker) so the heading paints before the app
// script. Fail the build if that copy drifts from REGIONS or the landing copy in CitiesPage.
import { readFileSync } from 'node:fs'
const html = readFileSync('index.html', 'utf8')
const homeShell = readFileSync('public/home-shell.js', 'utf8').replaceAll('\\"', '"')
const shipped = `${html}\n${homeShell}`
const city = readFileSync('src/lib/city.ts', 'utf8')
const page = readFileSync('src/pages/CitiesPage.tsx', 'utf8')
const block = city.slice(city.indexOf('REGIONS'), city.indexOf('export const ACTIVE_CITY'))
const regions = [...block.matchAll(/name: '([^']+)',\s*detail: '([^']+)'/g)].map((m) => [m[1], m[2]])
const problems = []
for (const [name, detail] of regions) {
  if (!html.includes(`>${name}</span>`)) problems.push(`missing city ${name}`)
  if (!html.includes(`>${detail}</span>`)) problems.push(`missing detail ${detail}`)
}
for (const text of ['Where are you eating?', 'Pick a city to open its guide.']) {
  if (!page.includes(text)) problems.push(`CitiesPage no longer says "${text}"`)
  if (!html.includes(text)) problems.push(`index.html no longer says "${text}"`)
}
if (regions.length !== (html.match(/class="city-card"/g) ?? []).length) problems.push('city count differs')
// Top 25 intro copy (fix77): every sentence in TopPage must appear verbatim in the static shell.
const top = readFileSync('src/pages/TopPage.tsx', 'utf8')
const unesc = (s) => s.replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const topHtml = unesc(shipped)
const topCopy = [...top.matchAll(/"([^"]*ranked by Augusto[^"]*)"/g)].map((m) => m[1])
topCopy.push('Restaurants only, one per brand. Owner scores only; a place with no score stays off the list.', 'Golden Fork · 2026')
if (topCopy.length !== regions.length + 2) problems.push(`expected ${regions.length} Top intros, found ${topCopy.length - 2}`)
for (const text of topCopy) {
  if (!top.includes(text)) problems.push(`TopPage no longer says "${text}"`)
  if (!topHtml.includes(text)) problems.push(`index.html Top shell missing "${text}"`)
}
for (const [name] of regions) if (!topHtml.includes(`Top 25 · ${name}</h1>`)) problems.push(`Top shell missing ${name}`)
const status = readFileSync('public/status.js', 'utf8')
for (const t of [...city.matchAll(/return '([^']+)'/g)].map((m) => m[1]).filter((t) => /^[A-Z]/.test(t))) {
  const js = t.replace('’', '\\u2019')
  if (!status.includes(`'${js}'`)) problems.push(`status.js missing area title ${t}`)
}
const home = readFileSync('src/pages/HomePage.tsx', 'utf8')
if (!home.includes('HOME_FEATURED')) problems.push('HomePage no longer reads HOME_FEATURED')
if (!status.includes("dataset.prerender = 'home'")) problems.push("status.js missing home prerender")
if (!html.includes('class="home-main outline-none pre-home"') && !html.includes("class='home-main outline-none pre-home'")) {
  if (!html.includes('pre-home')) problems.push('index.html missing pre-home shell')
}
if (!html.includes('src="./home-shell.js"')) problems.push('index.html missing home-shell.js')
if (html.includes('class="pre-home-city"')) problems.push('index.html still inlines city home shells')
if (!html.includes('id="pre-home-css"')) problems.push('index.html missing critical home CSS')
if (html.length > 50000) problems.push(`index.html is ${html.length} bytes, expected under 50000`)
if (/<script(?![^>]*\bsrc=)/i.test(html)) problems.push('index.html ships an inline script')
if (/\n[ \t]*\n[ \t]*\n/.test(html)) problems.push('index.html has repeated blank lines')
const featuredSource = readFileSync('src/content/home-featured.ts', 'utf8')
const featuredJson = featuredSource.slice(featuredSource.indexOf('{', featuredSource.indexOf('HOME_FEATURED')))
const featured = JSON.parse(featuredJson)

const eastside = featured.eastside
if (!eastside) problems.push('HOME_FEATURED missing eastside')
else {
  if (eastside.some((guide) => guide.slug === 'eastside-date-night')) problems.push('Eastside featured still includes date night')
  const bellevue = eastside.find((guide) => guide.slug === 'bellevue')
  if (!bellevue) problems.push('Eastside featured missing Bellevue Essentials')
  else if (bellevue.count !== 17) problems.push(`Bellevue Essentials featured count is ${bellevue.count}, expected 17`)
  if (eastside.length !== 5) problems.push(`Eastside featured has ${eastside.length}, expected 5`)
}
for (const guides of Object.values(featured)) {
  for (const guide of guides ?? []) {
    const photo = guide.photo
    if (!photo) continue
    if (!photo.src) problems.push(`${guide.slug} photo missing src`)
    // A guide cover is not a place: placeId may be omitted when alt is set.
    if (!photo.placeId && !photo.alt) problems.push(`${guide.slug} cover has no place and no alt`)
    if (photo.placeId && photo.alt) problems.push(`${guide.slug} photo credits a place and a cover alt`)
  }
}
const pikePhoto = featured.seattle?.find((guide) => guide.slug === 'pike-place')?.photo
if (!pikePhoto || pikePhoto.placeId || pikePhoto.placeName) problems.push('pike-place cover must not credit a place')
else if (pikePhoto.src !== '/photos/guide-pike-place.400.webp?v=2' || pikePhoto.src720 !== '/photos/guide-pike-place.720.webp?v=2') problems.push(`pike-place cover src is ${pikePhoto.src}`)
else if (!pikePhoto.srcSet?.includes('/photos/guide-pike-place.1600.webp?v=2 1600w') || !pikePhoto.srcSet?.includes('/photos/guide-pike-place.2400.webp?v=2 2400w')) problems.push('pike-place cover missing high-res srcset')
else if (pikePhoto.alt !== 'Pike Place Market sign at sunset') problems.push('pike-place cover alt')
else if (!shipped.includes('alt="Pike Place Market sign at sunset"') || !shipped.includes('/photos/guide-pike-place.400.webp?v=2')) problems.push('home shell missing pike-place cover')
const cocktailPhoto = featured.seattle?.find((guide) => guide.slug === 'cocktail-bars')?.photo
if (!cocktailPhoto || cocktailPhoto.placeId || cocktailPhoto.placeName) problems.push('cocktail-bars cover must not credit a place')
else if (cocktailPhoto.src !== '/photos/guide-cocktail-bars.400.webp' || cocktailPhoto.src720 !== '/photos/guide-cocktail-bars.720.webp') problems.push(`cocktail-bars cover src is ${cocktailPhoto.src}`)
else if (cocktailPhoto.alt !== 'Old Fashioned cocktail garnished with a cherry and orange peel') problems.push('cocktail-bars cover alt')
else if (!shipped.includes('alt="Old Fashioned cocktail garnished with a cherry and orange peel"') || !shipped.includes('/photos/guide-cocktail-bars.400.webp')) problems.push('home shell missing cocktail-bars cover')
for (const [city, name] of Object.entries({ seattle: 'Seattle', eastside: 'Eastside', bainbridge: 'Bainbridge Island', la: 'Los Angeles', santamonica: 'Santa Monica & Venice', beverlyhills: 'Beverly Hills', malibu: 'Malibu', sf: 'San Francisco', eastbay: 'East Bay', peninsula: 'Peninsula', northbay: 'North Bay', sandiego: 'San Diego', vancouver: 'Vancouver', portland: 'Portland', nyc: 'New York', denver: 'Denver', chicago: 'Chicago', nashville: 'Nashville', boston: 'Boston', cambridge: 'Cambridge', pullman: 'Pullman, WA', moscow: 'Moscow, ID' })) {
  if (!shipped.includes(`data-city="${city}"`)) problems.push(`home shell missing ${city}`)
  if (!topHtml.includes(`>${name}</h1>`)) problems.push(`home shell missing heading ${name}`)
  for (const guide of featured[city] ?? []) {
    if (!topHtml.includes(`>${guide.title}</h3>`)) problems.push(`home shell missing ${city} ${guide.title}`)
    if (!shipped.includes(`${guide.count} ${guide.count === 1 ? 'place' : 'places'}`)) problems.push(`home shell missing count for ${guide.slug}`)
  }
}
const cityPhotos = JSON.parse(readFileSync('src/content/city-photos.json', 'utf8'))
const photoIds = Object.keys(cityPhotos)
if (photoIds.length !== 22) problems.push(`expected 22 city photos, found ${photoIds.length}`)
for (const [id, photo] of Object.entries(cityPhotos)) {
  if (!shipped.includes(`data-city="${id}"`)) problems.push(`home shell missing ${id}`)
  if (!shipped.includes(photo.src)) problems.push(`hero missing ${id} photo`)
  if (!shipped.includes(photo.author)) problems.push(`hero missing credit for ${id}`)
  if (!shipped.includes(photo.licenseUrl)) problems.push(`hero missing license link for ${id}`)
}
if (shipped.includes('class="hero-mosaic"') || shipped.includes('class="hero-shot"')) problems.push('city hero still uses the place mosaic')
if (!shipped.includes('class="hero-city"')) problems.push('city hero missing full-bleed photo')
if (!shipped.includes('class="hero-credit"')) problems.push('city hero missing photo credit')
const cutoutCities = ['seattle', 'la', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'vancouver', 'portland', 'nyc', 'chicago', 'nashville', 'boston', 'pullman']
if ((shipped.match(/class="hero-cutout"/g) ?? []).length !== cutoutCities.length) problems.push(`expected ${cutoutCities.length} hero cutouts`)
for (const id of cutoutCities) {
  if (!cityPhotos[id].cutout) problems.push(`missing cutout field for ${id}`)
  else if (!shipped.includes(`data-srcset="${cityPhotos[id].cutout}"`)) problems.push(`hero missing ${id} cutout`)
  else if (!shipped.includes(`data-city="${id}"`) || !shipped.includes('class="hero-cutout-picture"')) problems.push(`hero cutout wrapper missing for ${id}`)
}
for (const [id, photo] of Object.entries(cityPhotos)) {
  if (!cutoutCities.includes(id) && photo.cutout) problems.push(`unexpected cutout for ${id}`)
}
if (cityPhotos.nyc.focalMobile !== '15% 50%') problems.push(`nyc focalMobile is ${cityPhotos.nyc.focalMobile}`)
if (!shipped.includes('--focal-m:15% 50%')) problems.push('nyc phone focal missing from hero')
if (!status.includes('/*HOME_CUTOUTS*/')) problems.push('status.js missing HOME_CUTOUTS')
for (const id of ['seattle', 'la', 'sf', 'sandiego', 'vancouver', 'portland', 'nyc', 'denver', 'chicago', 'nashville', 'boston', 'pullman']) {
  if (!html.includes(`class="city-card-photo" src="${cityPhotos[id].src720}"`)) problems.push(`picker missing ${id} city photo`)
}
if (problems.length) {
  console.error('prerender drift:\n' + problems.join('\n'))
  process.exit(1)
}
console.log(`prerender ok (${regions.length} cities)`)
