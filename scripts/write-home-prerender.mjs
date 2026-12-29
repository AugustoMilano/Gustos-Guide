// Build the static city-home first paint: inlined featured cards in index.html
// and a small HOME_FEATURED module the React home page reads without waiting
// for the city catalog, so phones do not flash a blank or skeleton screen.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(root, rel), 'utf8')
const loadJson = (rel) => JSON.parse(read(rel))

function writeIfChanged(rel, next) {
  const path = join(root, rel)
  const body = typeof next === 'string' ? next : Buffer.from(next)
  if (existsSync(path)) {
    const prev = readFileSync(path)
    if (typeof next === 'string' ? prev.toString('utf8') === next : prev.equals(body)) return false
  }
  writeFileSync(path, body)
  return true
}

const AREA_NAME = {
  seattle: 'Seattle',
  eastside: 'Eastside',
  bainbridge: 'Bainbridge Island',
  la: 'Los Angeles',
  santamonica: 'Santa Monica & Venice',
  beverlyhills: 'Beverly Hills',
  malibu: 'Malibu',
  sf: 'San Francisco',
  eastbay: 'East Bay',
  peninsula: 'Peninsula',
  northbay: 'North Bay',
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

const GUIDE_FILE = {
  seattle: 'src/content/guides.json',
  eastside: 'src/content/eastside.json',
  bainbridge: 'src/content/bainbridge.json',
  la: 'src/content/la.json',
  santamonica: 'src/content/santamonica.json',
  beverlyhills: 'src/content/beverlyhills.json',
  malibu: 'src/content/malibu.json',
  sf: 'src/content/sf.json',
  eastbay: 'src/content/sf.json',
  peninsula: 'src/content/sf.json',
  northbay: 'src/content/sf.json',
  sandiego: 'src/content/sd.json',
  vancouver: 'src/content/vancouver.json',
  portland: 'src/content/portland.json',
  nyc: 'src/content/nyc.json',
  denver: 'src/content/denver.json',
  chicago: 'src/content/chicago.json',
  nashville: 'src/content/nashville.json',
  boston: 'src/content/boston.json',
  cambridge: 'src/content/cambridge.json',
  pullman: 'src/content/palouse.json',
  moscow: 'src/content/palouse.json',
}

const PLACE_FILE = { ...GUIDE_FILE, seattle: 'src/content/places.json' }

const CATALOG_FILE = {
  seattle: 'src/content/index.json',
  eastside: 'src/content/eastside.json',
  bainbridge: 'src/content/bainbridge.json',
  la: 'src/content/la.json',
  santamonica: 'src/content/santamonica.json',
  beverlyhills: 'src/content/beverlyhills.json',
  malibu: 'src/content/malibu.json',
  sf: 'src/content/sf.json',
  eastbay: 'src/content/sf.json',
  peninsula: 'src/content/sf.json',
  northbay: 'src/content/sf.json',
  sandiego: 'src/content/sd.json',
  vancouver: 'src/content/vancouver.json',
  portland: 'src/content/portland.json',
  nyc: 'src/content/nyc.json',
  denver: 'src/content/denver.json',
  chicago: 'src/content/chicago.json',
  nashville: 'src/content/nashville.json',
  boston: 'src/content/boston.json',
  cambridge: 'src/content/cambridge.json',
  pullman: 'src/content/palouse.json',
  moscow: 'src/content/palouse.json',
}

function featuredSlugsFromSource(source) {
  const block = source.slice(source.indexOf('const lists: Record<CityId, string[]> = {'), source.indexOf('return lists[city]'))
  const lists = {}
  for (const match of block.matchAll(/^\s+([a-z]+): \[([^\]]*)\],?/gm)) {
    lists[match[1]] = [...match[2].matchAll(/'([^']+)'/g)].map((item) => item[1])
  }
  if (Object.keys(lists).length !== Object.keys(AREA_NAME).length) {
    throw new Error(`featured slug parse expected ${Object.keys(AREA_NAME).length} cities, got ${Object.keys(lists).join(', ')}`)
  }
  return lists
}

function placeIndex(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.places) ? data.places : Object.values(data?.places || data)
  const out = {}
  for (const place of list) if (place && place.id) out[place.id] = place
  return out
}

const CUTOUT_CITIES = ['seattle', 'la', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'vancouver', 'portland', 'nyc', 'chicago', 'nashville', 'boston', 'pullman']

const cityPhotos = loadJson('src/content/city-photos.json')
for (const city of Object.keys(AREA_NAME)) {
  const photo = cityPhotos[city]
  if (!photo?.src || !photo.src720 || !photo.focal || !photo.focalMobile || !photo.alt || !photo.author || !photo.license || !photo.licenseUrl || !photo.sourceUrl) {
    throw new Error(`city photo incomplete: ${city}`)
  }
  const wantsCutout = CUTOUT_CITIES.includes(city)
  if (wantsCutout && !photo.cutout) throw new Error(`cutout missing: ${city}`)
  if (!wantsCutout && photo.cutout) throw new Error(`unexpected cutout: ${city}`)
  if (photo.cutout && !existsSync(join(root, 'public', photo.cutout.replace(/^\//, '')))) {
    throw new Error(`cutout file missing: ${city} ${photo.cutout}`)
  }
}

const fullGuides = {}
const placeTables = {}

function guidesFor(city) {
  const file = GUIDE_FILE[city]
  const data = (fullGuides[file] ??= loadJson(file))
  return data.guides || data
}

function placesFor(city) {
  const file = PLACE_FILE[city]
  return (placeTables[file] ??= placeIndex(loadJson(file)))
}

function sizedPhoto(url) {
  if (!url || !url.startsWith('/photos/')) return null
  const stem = url.slice(8).replace(/\.(jpe?g|png|webp)$/i, '')
  if (!existsSync(join(root, `public/photos/${stem}.400.webp`))) return null
  const large = `public/photos/${stem}.720.webp`
  // Replacing a cached cover needs a new query so year-long photo caches fetch the new file.
  const bust = stem === 'guide-pike-place' ? '?v=2' : ''
  const photo = {
    src: `/photos/${stem}.400.webp${bust}`,
    src720: existsSync(join(root, large)) ? `/photos/${stem}.720.webp${bust}` : '',
  }
  if (stem === 'guide-pike-place') {
    const widths = [400, 720, 960, 1200, 1600, 2400].filter((width) => existsSync(join(root, `public/photos/${stem}.${width}.webp`)))
    photo.srcSet = widths.map((width) => `/photos/${stem}.${width}.webp${bust} ${width}w`).join(', ')
  }
  return photo
}

// Guide cover, not a place photo. A guide.cover field wins; the map is the
// fallback for covers that are not stored on the generated guide JSON.
const GUIDE_COVERS = {
  'pike-place': { src: '/photos/guide-pike-place.jpg', alt: 'Pike Place Market sign at sunset' },
  'cocktail-bars': { src: '/photos/guide-cocktail-bars.jpg', alt: 'Old Fashioned cocktail garnished with a cherry and orange peel' },
}

function coverOf(guide) {
  if (guide?.cover?.src) return guide.cover
  return GUIDE_COVERS[guide?.slug] || null
}

function leadPhoto(guide, places) {
  const cover = coverOf(guide)
  if (cover) {
    const file = sizedPhoto(cover.src)
    if (!file) throw new Error(`guide cover missing 400.webp: ${guide?.slug} ${cover.src}`)
    if (!cover.alt) throw new Error(`guide cover needs alt: ${guide?.slug}`)
    return { alt: cover.alt, ...file }
  }
  for (const entry of guide?.entries || []) {
    const place = places[entry.placeId]
    const photos = place?.photos?.length ? place.photos : place?.photo ? [place.photo] : []
    const shot = photos.find((photo) => photo && photo.url && photo.source !== 'illustration' && !photo.isIllustration)
    const file = sizedPhoto(shot?.url)
    if (place && file) return { placeId: place.id, placeName: place.name, ...file }
  }
  return null
}

function homeFeatured(lists) {
  const catalogs = {}
  const out = {}
  for (const [city, slugs] of Object.entries(lists)) {
    const file = CATALOG_FILE[city]
    const data = (catalogs[file] ??= loadJson(file))
    const guides = data.guides
    const picked = slugs
      .filter((slug) => slug === 'eastside-date-night' || !slug.includes('date-night'))
      .slice(0, 6)
    out[city] = picked.map((slug) => {
      const guide = guides.find((item) => item.slug === slug)
      if (!guide) throw new Error(`featured guide missing: ${city} ${slug}`)
      const count = Array.isArray(guide.entries) ? guide.entries.length : guide.count
      if (!Number.isInteger(count) || count < 0) throw new Error(`featured count missing: ${city} ${slug}`)
      const full = guidesFor(city).find((item) => item.slug === slug)
      return { slug, title: guide.title, count, photo: leadPhoto(full, placesFor(city)) }
    })
  }
  return out
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function countPlaces(count) {
  return `${count} ${count === 1 ? 'place' : 'places'}`
}

const CHEVRON = `<svg class="home-shortcut-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" /></svg>`

function OPEN_CTA(city) {
  return `<a class="near-cta-btn open-cta-btn" href="#/${city}/explore?open=1"><span class="near-cta-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" stroke-width="2.1" /><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" /></svg></span><span class="near-cta-copy"><strong>Open now</strong><small>What&rsquo;s open, on the map</small></span>${CHEVRON.replace('home-shortcut-arrow', 'near-cta-arrow')}</a>`
}

function NEAR_CTA(city, name) {
  return `<div class="near-cta"><div class="near-cta-row"><a class="near-cta-btn" href="#/${city}/explore"><span class="near-cta-icon" aria-hidden="true"><svg viewBox="0 0 16 16" width="22" height="22"><path d="M14 2 2 7l5 2 2 5 5-12Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg></span><span class="near-cta-copy"><strong>Near me</strong><small>Closest places first, on the map</small></span>${CHEVRON.replace('home-shortcut-arrow', 'near-cta-arrow')}</a>${OPEN_CTA(city)}</div><div class="near-cta-live" role="status" aria-live="polite"></div></div>`
}

function photoImg(photo) {
  const srcset = photo.srcSet
    ? ` srcset="${photo.srcSet}" sizes="(max-width: 767px) 78vw, 30vw"`
    : photo.src720 ? ` srcset="${photo.src} 400w, ${photo.src720} 720w" sizes="(max-width: 767px) 78vw, 30vw"` : ''
  return `<img src="${photo.src}"${srcset} alt="${escapeHtml(photo.alt || '')}" width="400" height="300" decoding="async" loading="lazy" />`
}

function stampCityPhotos(html) {
  const regions = [['Seattle', 'seattle'], ['Los Angeles', 'la'], ['San Francisco', 'sf'], ['San Diego', 'sandiego'], ['Vancouver', 'vancouver'], ['Portland', 'portland'], ['New York', 'nyc'], ['Denver', 'denver'], ['Chicago', 'chicago'], ['Nashville', 'nashville'], ['Boston', 'boston'], ['Pullman, WA', 'pullman']]
  return html.replace(/<button type="button" class="city-card">[\s\S]*?<\/button>/g, (button) => {
    const open = (button.match(/<span\b/g) || []).length
    const close = (button.match(/<\/span>/g) || []).length
    const balanced = open > close
      ? button.replace('<svg class="city-card-chevron"', `${'</span>'.repeat(open - close)}<svg class="city-card-chevron"`)
      : button
    const plain = balanced.includes('city-card-photo')
      ? balanced
          .replace(/<span class="city-card-main"><img class="city-card-photo"[^>]*>/, '')
          .replace(/<\/span>(<svg class="city-card-chevron")/, '$1')
      : balanced
    const name = plain.match(/leading-none">([^<]+)</)?.[1]
    const id = regions.find(([label]) => label === name)?.[1]
    const photo = id ? cityPhotos[id] : null
    if (!photo) return plain
    const img = `<img class="city-card-photo" src="${photo.src720}" alt="" width="72" height="72" decoding="async" loading="lazy" style="--focal:${escapeHtml(photo.focal)}">`
    return plain
      .replace('<span class="min-w-0 text-left">', `<span class="city-card-main">${img}<span class="min-w-0 text-left">`)
      .replace('<svg class="city-card-chevron"', '</span><svg class="city-card-chevron"')
  })
}

// 1x1 transparent gif. Desktop (and every hidden city) keeps this as the img src
// so the landmark webp is not requested until a phone media match promotes it.
const CUTOUT_FALLBACK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

function cityHero(city) {
  const photo = cityPhotos[city]
  const srcset = `${photo.src720} 720w, ${photo.src} 1600w`
  // data-src, not src: the parser would otherwise fetch every city's photo.
  // status.js promotes the open city; home-stage does the same on navigation.
  const img = `<img class="hero-city" data-src="${escapeHtml(photo.src)}" data-srcset="${escapeHtml(srcset)}" sizes="100vw" alt="${escapeHtml(photo.alt)}" width="1600" height="900" style="--focal:${escapeHtml(photo.focal)};--focal-m:${escapeHtml(photo.focalMobile)}">`
  // data-srcset, same reason: all 17 heroes are in the document. The source
  // media blocks a desktop fetch even if srcset is set; status.js and home-stage
  // set it only for the open city, and only when the viewport is a phone.
  const cutout = photo.cutout
    ? `<picture class="hero-cutout-picture" aria-hidden="true"><source media="(max-width: 767px)" data-srcset="${escapeHtml(photo.cutout)}"><img class="hero-cutout" alt="" aria-hidden="true" decoding="async" src="${CUTOUT_FALLBACK}" style="--focal-m:${escapeHtml(photo.focalMobile)}"></picture>`
    : ''
  const credit = `<p class="hero-credit">Photo: <a href="${escapeHtml(photo.sourceUrl)}">${escapeHtml(photo.author)}</a> · <a href="${escapeHtml(photo.licenseUrl)}" rel="license">${escapeHtml(photo.license)}</a></p>`
  return { img, cutout, credit }
}

function cityShell(city, name, featured) {
  const { img, cutout, credit } = cityHero(city)
  const cards = featured
    .map((guide) => {
      const frame = guide.photo ? `<span class="guide-photo">${photoImg(guide.photo)}</span>` : ''
      return `<a href="#/${city}/guide/${escapeHtml(guide.slug)}" class="guide-card${guide.photo ? ' guide-photo-card' : ''}">${frame}<span class="guide-card-copy"><p class="text-xs font-bold uppercase tracking-[0.14em] tabular-nums">${escapeHtml(countPlaces(guide.count))}</p><h3 class="mt-2 font-serif text-3xl italic">${escapeHtml(guide.title)}</h3></span></a>`
    })
    .join('')
  return `<div class="pre-home-city" data-city="${city}"><section class="hero hero-stage static-hero on-navy relative overflow-hidden">${img}<div class="hero-layout"><div class="hero-copy"><p class="hero-kicker">Gusto's Guide</p><h1 class="display text-on-hero">${escapeHtml(name)}</h1></div></div>${cutout}${credit}</section><div class="static-rest mx-auto max-w-6xl px-4 pt-8 pb-8"><section class="home-plan" aria-labelledby="pre-plan-${city}"><h2 id="pre-plan-${city}" class="font-serif text-4xl italic pre-plan-title">Plan my night</h2><p class="mt-2 max-w-xl text-sm">Say what you want, or the stops in order. Picks stay inside this guide.</p><div class="mt-4 max-w-xl"><form action="#/${city}/night"><label class="field" for="pre-home-night-${city}"><span>What sounds good?</span><textarea id="pre-home-night-${city}" class="pre-plan-input" rows="3" autocomplete="off" maxlength="400" placeholder="drinks, then dinner, then dessert"></textarea></label><button type="submit" class="btn btn-coral mt-3">Plan it</button></form></div></section><section class="mt-8" aria-labelledby="pre-featured-${city}"><h2 id="pre-featured-${city}" class="font-serif text-4xl italic">Featured guides</h2><div class="home-featured mt-4">${cards}</div></section><section class="home-shortcuts mt-6" aria-label="Tonight and Top 25"><a href="#/${city}/tonight" class="guide-card home-shortcut"><span class="home-shortcut-copy"><p class="text-xs font-bold uppercase tracking-[0.14em]">Open now</p><h2 class="mt-2 font-serif text-3xl italic">Tonight</h2></span>${CHEVRON}</a><a href="#/${city}/top" class="guide-card home-shortcut"><span class="home-shortcut-copy"><p class="text-xs font-bold uppercase tracking-[0.14em]">Ranked</p><h2 class="mt-2 font-serif text-3xl italic">Top 25</h2></span>${CHEVRON}</a></section><p class="mt-8"><a href="#/${city}/guides" class="btn btn-coral">Browse all guides</a></p></div></div>`
}

const CRITICAL_CSS = `html[data-prerender]{--color-cream:#eee3d6;--color-navy:#141f4d;--color-ink:#181818;--color-coral:#ff5330;--color-card:#fffaf3;--gutter:12px;--card-pad:16px;--icon-md:24px;--hit:44px;--header-pad:max(8px, env(safe-area-inset-top, 0px));--header-offset:5.25rem}
html[data-prerender='1']{--header-offset:calc(69px + var(--header-pad))}
html[data-prerender][data-pre-region='sandiego'],html[data-prerender][data-pre-region='vancouver'],html[data-prerender][data-pre-region='portland'],html[data-prerender][data-pre-region='nyc'],html[data-prerender][data-pre-region='denver'],html[data-prerender][data-pre-region='chicago'],html[data-prerender][data-pre-region='nashville']{--header-offset:calc(79px + var(--header-pad))}
html[data-prerender][data-pre-region='seattle'],html[data-prerender][data-pre-region='la'],html[data-prerender][data-pre-region='sf'],html[data-prerender][data-pre-region='boston'],html[data-prerender][data-pre-region='pullman']{--header-offset:calc(87px + var(--header-pad))}
@media (min-width:1024px) and (max-width:1027px){html[data-prerender][data-pre-region='sf'],html[data-prerender][data-pre-region='la']{--header-offset:calc(134px + var(--header-pad))}}
@media (min-width:640px) and (max-width:1023px){html[data-prerender][data-pre-region='seattle'],html[data-prerender][data-pre-region='la'],html[data-prerender][data-pre-region='sf'],html[data-prerender][data-pre-region='boston'],html[data-prerender][data-pre-region='pullman']{--header-offset:calc(137px + var(--header-pad))}}
@media (max-width:639px){html[data-prerender][data-pre-region='sandiego'],html[data-prerender][data-pre-region='vancouver'],html[data-prerender][data-pre-region='portland'],html[data-prerender][data-pre-region='nyc'],html[data-prerender][data-pre-region='denver'],html[data-prerender][data-pre-region='chicago'],html[data-prerender][data-pre-region='nashville']{--header-offset:calc(131px + var(--header-pad))}html[data-prerender][data-pre-region='seattle'],html[data-prerender][data-pre-region='la'],html[data-prerender][data-pre-region='sf'],html[data-prerender][data-pre-region='boston'],html[data-prerender][data-pre-region='pullman']{--header-offset:calc(191px + var(--header-pad))}}
html[data-prerender] body{margin:0;background:var(--status-bar,#141f4d);color:var(--color-ink);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif}
.skip{position:absolute;left:1rem;top:.5rem;z-index:80;clip-path:inset(50%);opacity:0;pointer-events:none;background:#ff5330;color:#181818;border:2px solid #181818;padding:.55rem .8rem;font-weight:700}
.skip:focus-visible{clip-path:none;opacity:1;pointer-events:auto}
main.pre-landing,main.pre-top,main.pre-place,.pre-home,.pre-home-city,.pre-top-r{display:none}
html[data-prerender='1'] main.pre-landing{display:flex;flex-direction:column}
html[data-prerender='1'] .city-card-main{display:flex;flex:1;align-items:center;gap:14px;min-width:0}
html[data-prerender='1'] .city-card-photo{width:72px;height:72px;flex:none;border-radius:18px;object-fit:cover;object-position:var(--focal, center)}
html[data-prerender='top'] main.pre-top{display:block}
html[data-prerender='place'] main.pre-place{display:block}
html[data-prerender='home'] .pre-home{display:block}
html[data-prerender='home'][data-area='seattle'] .pre-home-city[data-city='seattle'],
html[data-prerender='home'][data-area='eastside'] .pre-home-city[data-city='eastside'],
html[data-prerender='home'][data-area='bainbridge'] .pre-home-city[data-city='bainbridge'],
html[data-prerender='home'][data-area='la'] .pre-home-city[data-city='la'],
html[data-prerender='home'][data-area='santamonica'] .pre-home-city[data-city='santamonica'],
html[data-prerender='home'][data-area='beverlyhills'] .pre-home-city[data-city='beverlyhills'],
html[data-prerender='home'][data-area='malibu'] .pre-home-city[data-city='malibu'],
html[data-prerender='home'][data-area='sf'] .pre-home-city[data-city='sf'],
html[data-prerender='home'][data-area='eastbay'] .pre-home-city[data-city='eastbay'],
html[data-prerender='home'][data-area='peninsula'] .pre-home-city[data-city='peninsula'],
html[data-prerender='home'][data-area='northbay'] .pre-home-city[data-city='northbay'],
html[data-prerender='home'][data-area='sandiego'] .pre-home-city[data-city='sandiego'],
html[data-prerender='home'][data-area='vancouver'] .pre-home-city[data-city='vancouver'],
html[data-prerender='home'][data-area='portland'] .pre-home-city[data-city='portland'],
html[data-prerender='home'][data-area='nyc'] .pre-home-city[data-city='nyc'],
html[data-prerender='home'][data-area='denver'] .pre-home-city[data-city='denver'],
html[data-prerender='home'][data-area='chicago'] .pre-home-city[data-city='chicago'],
html[data-prerender='home'][data-area='nashville'] .pre-home-city[data-city='nashville'],
html[data-prerender='home'][data-area='boston'] .pre-home-city[data-city='boston'],
html[data-prerender='home'][data-area='cambridge'] .pre-home-city[data-city='cambridge'],
html[data-prerender='home'][data-area='pullman'] .pre-home-city[data-city='pullman'],
html[data-prerender='home'][data-area='moscow'] .pre-home-city[data-city='moscow']{display:block}
html[data-prerender='home'] .hero{position:relative;display:flex;flex-direction:column;min-height:calc(var(--header-offset) + 22rem);overflow:hidden;background:#141f4d;color:#fffaf3;border-bottom-left-radius:32px;border-bottom-right-radius:32px}
html[data-prerender='home'] .hero-city{position:absolute;inset:0;z-index:0;width:100%;height:100%;object-fit:cover;object-position:var(--focal, center 35%)}
html[data-prerender='home'] .hero-cutout-picture{display:none}
@media (max-width:767px){html[data-prerender='home'] .hero{height:calc(var(--hero-photo-top, var(--header-offset)) + 22rem)}html[data-prerender='home'] .hero-city{top:var(--hero-photo-top, var(--header-offset));bottom:auto;height:calc(100% - var(--hero-photo-top, var(--header-offset)));object-position:var(--focal-m, center 50%)}}@media (max-width:767px) and (max-height:640px){html[data-prerender='home'] .hero{height:calc(100svh - 5.25rem - env(safe-area-inset-bottom, 0px));min-height:0}}
html[data-prerender='home'] .hero-stage::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgb(8 14 36 / 72%) 0%,rgb(8 14 36 / 10%) 46%,rgb(8 14 36 / 74%) 100%)}
html[data-prerender='home'] .hero-layout{position:relative;z-index:2;display:grid;flex:1 1 auto;gap:1.25rem;max-width:72rem;margin-inline:auto;padding:calc(var(--header-offset) + .35rem) 1rem 2.75rem}
html[data-prerender='home'] .hero-copy{padding:0;max-width:none}
html[data-prerender='home'] .hero-credit{position:absolute;z-index:2;right:.85rem;bottom:.7rem;max-width:min(28rem,calc(100% - 1.7rem));margin:0;padding:.2rem .6rem;border-radius:12px;background:rgb(8 14 36 / 68%);color:#fffaf3;font-size:.6875rem;font-weight:650;line-height:1.35;text-align:right}
html[data-prerender='home'] .hero-credit a{color:inherit;text-decoration:underline;text-underline-offset:2px}
html[data-prerender='home'] h1.display{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-weight:600;font-size:clamp(5.75rem,20vw,8.5rem);line-height:.88;letter-spacing:-.045em;margin:0}
html[data-prerender='home'] .hero-kicker{margin:0 0 .35rem;color:#ffb09a;font-size:.75rem;font-weight:700}
@media (max-width:767px){html[data-prerender='home'] .hero-cutout-picture{display:block;position:absolute;z-index:3;pointer-events:none;top:var(--hero-photo-top, var(--header-offset));right:0;bottom:auto;left:0;width:100%;height:calc(100% - var(--hero-photo-top, var(--header-offset)));margin:0;padding:0;border:0}html[data-prerender='home'] .hero-cutout{display:block;width:100%;height:100%;object-fit:cover;object-position:var(--focal-m, center 50%);pointer-events:none}html[data-prerender='home'] .pre-home-city:has(.hero-cutout-picture) .hero-layout{z-index:auto}html[data-prerender='home'] .pre-home-city:has(.hero-cutout-picture) .hero-kicker{position:relative;z-index:4}html[data-prerender='home'] .pre-home-city:has(.hero-cutout-picture) h1.display{position:relative;z-index:2}html[data-prerender='home'] .pre-home-city:has(.hero-cutout-picture) .hero-credit{z-index:4}}@media (max-width:753px){html[data-prerender='home'] .pre-home-city[data-city='la'] h1.display{transform:translateY(-4px)}}@media (min-width:430px) and (max-width:767px){html[data-prerender='home'] .pre-home-city[data-city='nyc'] .hero-layout{margin-left:0;margin-right:auto;padding-left:16px}html[data-prerender='home'] .pre-home-city[data-city='nyc'] h1.display{max-width:4.2em;font-size:92px;line-height:.88}html[data-prerender='home'] .pre-home-city[data-city='nyc'] img.hero-city,html[data-prerender='home'] .pre-home-city[data-city='nyc'] .hero-cutout{object-position:calc(57.2px / (771.5px - 100vw) * 100%) 50%}}@media (min-width:715px) and (max-width:767px){html[data-prerender='home'] .pre-home-city[data-city='nyc'] img.hero-city,html[data-prerender='home'] .pre-home-city[data-city='nyc'] .hero-cutout{object-position:100% 50%}html[data-prerender='home'] .pre-home-city[data-city='nyc'] img.hero-city,html[data-prerender='home'] .pre-home-city[data-city='nyc'] .hero-cutout-picture{transform-origin:0% 100%;transform:translateX(calc(-90px - 1.12 * (100vw - 767px))) scale(1.12)}}@media (max-width:767px){.pre-home-city[data-city='vancouver'] h1.display{font-size:min(92px,calc((100vw - 32px) / 4.752))}.pre-home-city[data-city='peninsula'] h1.display{font-size:min(92px,calc((100vw - 32px) / 4.353))}.pre-home-city[data-city='pullman'] h1.display{font-size:min(92px,calc((100vw - 32px) / 3.921))}.pre-home-city[data-city='portland'] h1.display{font-size:min(92px,calc((100vw - 32px) / 3.845))}.pre-home-city[data-city='nashville'] h1.display{font-size:min(92px,calc((100vw - 32px) / 4.085))}}@media (max-width:414px){.pre-home-city[data-city='sf'] h1.display{font-size:min(92px,calc((100vw - 32px) / 4.167))}}
html[data-prerender='home'] .guide-photo{display:block;aspect-ratio:4/3;overflow:hidden;border-radius:18px 18px 0 0}
html[data-prerender='home'] .guide-photo img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}
html[data-prerender='home'] .guide-card-copy{display:block;padding:var(--card-pad)}
html[data-prerender='home'] .static-rest{display:none}
@media (min-width:900px){html[data-prerender='home'] .hero{min-height:calc(var(--header-offset) + 28rem)}html[data-prerender='home'] .hero-layout{grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:end}}
html[data-prerender='home'][data-area='pullman'] .hero{background:linear-gradient(160deg,#981e32 0%,#7a1828 62%,#4d5054 100%)}
html[data-prerender='home'] .hero-stage .hero-copy{padding:0}
html[data-prerender='home'] .font-serif,html[data-prerender='home'] h1,html[data-prerender='home'] h2,html[data-prerender='home'] h3{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif;font-style:normal;font-weight:600;letter-spacing:-.022em;line-height:1.12;margin:0}
html[data-prerender='home'] .text-on-hero{color:#eee3d6}
html[data-prerender='home'] .text-5xl{font-size:3rem;line-height:1.12}
html[data-prerender='home'] .text-6xl{font-size:3.75rem}
html[data-prerender='home'] .text-4xl{font-size:2.25rem}
html[data-prerender='home'] .text-3xl{font-size:1.875rem}
html[data-prerender='home'] .text-xs{font-size:.75rem}
html[data-prerender='home'] .text-sm{font-size:.875rem}
html[data-prerender='home'] .font-bold{font-weight:700}
html[data-prerender='home'] .uppercase{text-transform:uppercase}
html[data-prerender='home'] .tracking-\\[0\\.14em\\]{letter-spacing:.14em}
html[data-prerender='home'] .mx-auto{margin-left:auto;margin-right:auto}
html[data-prerender='home'] .max-w-6xl{max-width:72rem}
html[data-prerender='home'] .max-w-3xl{max-width:48rem}
html[data-prerender='home'] .max-w-xl{max-width:36rem}
html[data-prerender='home'] .px-4{padding-left:1rem;padding-right:1rem}
html[data-prerender='home'] .pt-8{padding-top:2rem}
html[data-prerender='home'] .pb-8{padding-bottom:2rem}
html[data-prerender='home'] .pb-16{padding-bottom:4rem}
html[data-prerender='home'] .mt-2{margin-top:.5rem}
html[data-prerender='home'] .mt-4{margin-top:1rem}
html[data-prerender='home'] .mt-5{margin-top:1.25rem}
html[data-prerender='home'] .mt-6{margin-top:1.5rem}
html[data-prerender='home'] .mt-8{margin-top:2rem}
html[data-prerender='home'] .guide-card{display:flex;flex-direction:column;align-items:stretch;min-width:0;min-height:3.25rem;border:1px solid rgb(24 24 24 / 8%);background:var(--color-card);padding:var(--card-pad);border-radius:20px;box-shadow:0 10px 28px rgb(20 31 77 / 8%);color:inherit;text-decoration:none}
html[data-prerender='home'] .home-featured,html[data-prerender='home'] .home-shortcuts{display:grid;align-items:stretch;gap:var(--gutter);grid-template-columns:minmax(0,1fr)}
html[data-prerender='home'] .home-featured .guide-card{height:100%;min-height:9.5rem}
html[data-prerender='home'] .home-plan{background:var(--color-card);border:1px solid rgb(24 24 24 / 8%);border-radius:28px;padding:24px;box-shadow:0 12px 32px rgb(20 31 77 / 8%)}
html[data-prerender='home'] .home-search .glass-input{min-height:52px;border-radius:999px}
html[data-prerender='home'] .home-shortcut{flex-direction:row;align-items:center;justify-content:space-between;gap:12px;height:100%;min-height:var(--hit)}
html[data-prerender='home'] .home-shortcut-arrow{flex:none;width:var(--icon-md);height:var(--icon-md);opacity:.7}
html[data-prerender='home'] .field{display:flex;flex-direction:column;gap:.35rem}
html[data-prerender='home'] .field span{font-size:.875rem}
html[data-prerender='home'] .glass-input,html[data-prerender='home'] textarea{width:100%;box-sizing:border-box;min-height:44px;border:1px solid rgb(24 24 24 / 8%);border-radius:20px;padding:.7rem 1rem;background:#fffaf3;color:#181818;font:inherit}
html[data-prerender='home'] .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:.55rem 1rem;border-radius:999px;border:2px solid #181818;background:#fffaf3;color:#181818;font-weight:700;text-decoration:none}
html[data-prerender='home'] .btn-coral{background:#ff5330}
html[data-prerender='1'] .near-cta{margin-top:1.25rem}
html[data-prerender='1'] .near-cta-btn{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:64px;padding:10px 16px 10px 12px;border:0;border-radius:22px;background:linear-gradient(135deg,#ff6a45,#ff5330);color:#181818;font:inherit;text-align:left;cursor:pointer;box-shadow:0 10px 28px rgb(255 83 48 / 38%)}
html[data-prerender='1'] .near-cta-icon{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#fffaf3;color:#ff5330}
html[data-prerender='1'] .near-cta-copy{display:flex;flex-direction:column;min-width:0}
html[data-prerender='1'] .near-cta-copy strong{font-weight:800;font-size:1.125rem;line-height:1.2}
html[data-prerender='1'] .near-cta-copy small{font-size:.8125rem;font-weight:650;line-height:1.3}
html[data-prerender='1'] .near-cta-arrow{flex:none;margin-left:auto;opacity:.75}
html[data-prerender='home'] .near-cta{margin-top:1.1rem;max-width:30rem}
html[data-prerender='home'] .near-cta-btn{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:64px;padding:10px 16px 10px 12px;border-radius:22px;background:linear-gradient(135deg,#ff6a45,#ff5330);color:#181818;text-decoration:none;box-shadow:0 10px 28px rgb(255 83 48 / 38%)}
html[data-prerender='home'] .near-cta-icon{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#fffaf3;color:#ff5330}
html[data-prerender='home'] .near-cta-copy{display:flex;flex-direction:column;min-width:0}
html[data-prerender='home'] .near-cta-copy strong{font-weight:800;font-size:1.125rem;line-height:1.2}
html[data-prerender='home'] .near-cta-copy small{font-size:.8125rem;font-weight:650;line-height:1.3}
html[data-prerender='home'] .near-cta-arrow{flex:none;margin-left:auto;opacity:.75}
html[data-prerender='home'] .near-cta-row{display:grid;gap:10px}
html[data-prerender='home'] .open-cta-btn{min-height:56px;padding-top:6px;padding-bottom:6px;background:#fffaf3;color:#141f4d;box-shadow:0 8px 22px rgb(10 16 40 / 28%),inset 0 0 0 1px rgb(20 31 77 / 8%)}
html[data-prerender='home'] .open-cta-btn .near-cta-icon{width:40px;height:40px;background:#141f4d;color:#fffaf3}
@media (min-width:640px){html[data-prerender='home'] .near-cta{max-width:44rem}html[data-prerender='home'] .near-cta-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch}html[data-prerender='home'] .open-cta-btn{min-height:64px}}
@media (min-width:40rem){
  html[data-prerender='home'] .home-featured,html[data-prerender='home'] .home-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))}
  html[data-prerender='home'] .text-6xl,html[data-prerender='home'] .sm\\:text-6xl{font-size:3.75rem}
}
@media (min-width:64rem){
  html[data-prerender='home'] .home-featured{grid-template-columns:repeat(3,minmax(0,1fr))}
  html[data-prerender='home'] .home-featured .guide-card:first-child{grid-column:span 2;min-height:12rem}
}
@media (prefers-color-scheme: dark){
  html[data-prerender]{--color-cream:#12100e;--color-ink:#f4efe8;--color-card:#1e1b18}
  html[data-prerender='home'] .guide-card,html[data-prerender='home'] .home-plan{background:#262220;border-color:rgb(244 239 232 / 10%);color:#f4efe8}
  html[data-prerender='home'] .glass-input,html[data-prerender='home'] textarea{background:#1e1b18;color:#f4efe8;border-color:rgb(244 239 232 / 14%)}
  html[data-prerender='home'] .btn:not(.btn-coral){background:#1e1b18;color:#f4efe8;border-color:#f4efe8}
  html[data-prerender='home'] .open-cta-btn{background:#1e1b18;color:#f4efe8}
}
`

function replaceBlock(haystack, start, end, inner) {
  const a = haystack.indexOf(start)
  const b = haystack.indexOf(end)
  if (a < 0 || b < 0 || b < a) throw new Error(`missing markers ${start}`)
  return haystack.slice(0, a) + start + inner + end + haystack.slice(b + end.length)
}

function upsertHeadStyle(html) {
  const start = '<!--home-critical-css-start-->'
  const end = '<!--home-critical-css-end-->'
  const block = `${start}\n    <style id="pre-home-css">${CRITICAL_CSS}</style>\n    ${end}`
  if (html.includes(start) && html.includes(end)) return replaceBlock(html, start, end, `\n    <style id="pre-home-css">${CRITICAL_CSS}</style>\n    `)
  if (!html.includes('<script src="./status.js"></script>')) throw new Error('status.js tag missing')
  return html.replace('<script src="./status.js"></script>', `<script src="./status.js"></script>\n    ${block}`)
}

function upsertHomeShell(html, inner) {
  const start = '<!--home-prerender-start-->'
  const end = '<!--home-prerender-end-->'
  // Drop any previous shell, the boot script, and the blank lines the old rewrite
  // accumulated between Skip and #root. Then write one canonical block.
  html = html.replace(/\n?[ \t]*<!--home-prerender-start-->[\s\S]*?<!--home-prerender-end-->/, '')
  html = html.replace(/\n?[ \t]*<script src="\.\/home-shell\.js"><\/script>/, '')
  const skipClose = html.indexOf('</button>', html.indexOf('id="skip-to-content"'))
  const rootOpen = html.indexOf('<div id="root">')
  if (skipClose < 0 || rootOpen < 0 || skipClose > rootOpen) throw new Error('skip link or root missing')
  const before = html.slice(0, skipClose + '</button>'.length)
  const after = html.slice(rootOpen)
  return `${before}\n    ${start}${inner}${end}\n    ${after}`
}

const lists = featuredSlugsFromSource(read('src/components/SmartResults.tsx'))
const featured = homeFeatured(lists)
if ((featured.eastside ?? []).some((guide) => guide.slug === 'eastside-date-night')) {
  throw new Error('Eastside date night must stay off the home featured list')
}
const bellevue = featured.eastside.find((guide) => guide.slug === 'bellevue')
if (!bellevue || bellevue.count !== 17) throw new Error('Bellevue Essentials must be 17 places on the Eastside home')

const ts = `import type { CityId } from '../lib/city.ts'\n\nexport type HomeFeaturedPhoto = {\n  src: string\n  src720: string\n  srcSet?: string\n  placeId?: string\n  placeName?: string\n  alt?: string\n}\n\nexport type HomeFeaturedGuide = {\n  slug: string\n  title: string\n  count: number\n  photo: HomeFeaturedPhoto | null\n}\n\nexport const HOME_FEATURED: Record<CityId, HomeFeaturedGuide[]> = ${JSON.stringify(featured, null, 2)}\n`
writeIfChanged('src/content/home-featured.ts', ts)

const shells = Object.fromEntries(
  Object.entries(AREA_NAME).map(([city, name]) => [city, cityShell(city, name, featured[city])]),
)
// City shells live in home-shell.js so the first document stays small. The empty
// host stays outside #root: React replaces the root, and Lighthouse would otherwise
// wait on the app script for the city title.
const homeMain = `<div class="home-main outline-none pre-home" tabindex="-1"></div>\n    <script src="./home-shell.js"></script>`
const homeShellJs = `// Generated by scripts/write-home-prerender.mjs. Do not edit.
;(function () {
  var shells = ${JSON.stringify(shells)}
  var host = document.querySelector('.pre-home')
  if (!host || host.firstChild) return
  // Keep every city in the host. The live home hero is this static shell, and
  // in-app city switches only flip data-area; they do not reload the document.
  var html = ''
  for (var city in shells) html += shells[city]
  host.innerHTML = html
})()
`
writeIfChanged('public/home-shell.js', homeShellJs)

let html = read('index.html')
html = upsertHeadStyle(html)
html = upsertHomeShell(html, homeMain)
if (!html.includes('id="skip-to-content"')) throw new Error('skip link missing from index.html')
const skipAt = html.indexOf('id="skip-to-content"')
const prerenderAt = html.indexOf('<!--home-prerender-start-->')
if (skipAt < 0 || prerenderAt < 0 || skipAt > prerenderAt) throw new Error('Skip to content must come before the pre-rendered hero')
if (/<script(?![^>]*\bsrc=)/i.test(html)) throw new Error('index.html must not ship an inline script; CSP blocks it')
const statusSource = readFileSync(join(root, 'public/status.js'), 'utf8')
if (!statusSource.includes("closest('#skip-to-content')")) throw new Error('status.js must activate Skip to content before the app bundle')
html = stampCityPhotos(html)
writeIfChanged('index.html', html)

const heroes = {}
const cutouts = {}
for (const city of Object.keys(AREA_NAME)) {
  heroes[city] = cityPhotos[city].src
  if (cityPhotos[city].cutout) cutouts[city] = cityPhotos[city].cutout
}
const statusPath = join(root, 'public/status.js')
let status = readFileSync(statusPath, 'utf8')
if (!status.includes('/*HOME_HEROES*/')) throw new Error('status.js missing HOME_HEROES')
if (!status.includes('/*HOME_CUTOUTS*/')) throw new Error('status.js missing HOME_CUTOUTS')
status = status.replace(/\/\*HOME_HEROES\*\/\{[\s\S]*?\}/, `/*HOME_HEROES*/${JSON.stringify(heroes)}`)
status = status.replace(/\/\*HOME_CUTOUTS\*\/\{[\s\S]*?\}/, `/*HOME_CUTOUTS*/${JSON.stringify(cutouts)}`)
writeIfChanged('public/status.js', status)

const fontSrc = join(root, 'node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2')
const fontDir = join(root, 'public/fonts')
mkdirSync(fontDir, { recursive: true })
writeIfChanged('public/fonts/fraunces-latin.woff2', readFileSync(fontSrc))

const withPhoto = Object.values(featured).flat().filter((guide) => guide.photo).length
console.log(`home prerender ok (${Object.keys(featured).length} cities, ${withPhoto} photo cards)`)
