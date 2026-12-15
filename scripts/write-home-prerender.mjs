// Build the static city-home first paint: inlined featured cards in index.html
// and a small HOME_FEATURED module the React home page reads without waiting
// for the city catalog, so phones do not flash a blank or skeleton screen.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(root, rel), 'utf8')
const loadJson = (rel) => JSON.parse(read(rel))

const AREA_NAME = {
  seattle: 'Seattle',
  eastside: 'Eastside',
  la: 'Los Angeles',
  sf: 'San Francisco',
  eastbay: 'East Bay',
  peninsula: 'Peninsula',
  northbay: 'North Bay',
  sandiego: 'San Diego',
  vancouver: 'Vancouver',
  portland: 'Portland',
  nyc: 'New York',
  denver: 'Denver/Boulder',
  chicago: 'Chicago',
  nashville: 'Nashville',
  boston: 'Boston',
  pullman: 'Pullman, WA',
  moscow: 'Moscow, ID',
}

const CATALOG_FILE = {
  seattle: 'src/content/index.json',
  eastside: 'src/content/eastside.json',
  la: 'src/content/la.json',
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
      return { slug, title: guide.title, count }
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

function cityShell(city, name, featured) {
  const cards = featured
    .map(
      (guide) =>
        `<a href="#/${city}/guide/${escapeHtml(guide.slug)}" class="guide-card"><p class="text-xs font-bold uppercase tracking-[0.14em] tabular-nums">${escapeHtml(countPlaces(guide.count))}</p><h3 class="mt-2 font-serif text-3xl italic">${escapeHtml(guide.title)}</h3></a>`,
    )
    .join('')
  return `<div class="pre-home-city" data-city="${city}"><section class="hero on-navy relative overflow-hidden"><div class="hero-copy relative mx-auto max-w-6xl px-4 pt-28 pb-8 sm:pt-32"><h1 class="max-w-3xl font-serif text-5xl italic leading-[1.05] text-on-hero sm:text-6xl">${escapeHtml(name)}</h1>${NEAR_CTA(city, name)}<form class="mt-5" role="search" action="#/${city}"><label class="field home-search" for="pre-home-search-${city}"><span class="text-on-hero">Search guides and places</span><input id="pre-home-search-${city}" class="glass-input w-full" autocomplete="off" placeholder="Place or neighborhood" /></label></form></div></section><div class="mx-auto max-w-6xl px-4 pt-8 pb-16"><section class="home-plan" aria-labelledby="pre-plan-${city}"><h2 id="pre-plan-${city}" class="font-serif text-4xl italic pre-plan-title">Plan my night</h2><p class="mt-2 max-w-xl text-sm">Say what you want, or the stops in order. Picks stay inside this guide.</p><div class="mt-4 max-w-xl"><form action="#/${city}/night"><label class="field" for="pre-home-night-${city}"><span>What sounds good?</span><textarea id="pre-home-night-${city}" class="pre-plan-input" rows="3" autocomplete="off" maxlength="400" placeholder="drinks, then dinner, then dessert"></textarea></label><button type="submit" class="btn btn-coral mt-3">Plan it</button></form></div></section><section class="mt-8" aria-labelledby="pre-featured-${city}"><h2 id="pre-featured-${city}" class="font-serif text-4xl italic">Featured guides</h2><div class="home-featured mt-4">${cards}</div></section><section class="home-shortcuts mt-6" aria-label="Tonight and Top 25"><a href="#/${city}/tonight" class="guide-card home-shortcut"><span class="home-shortcut-copy"><p class="text-xs font-bold uppercase tracking-[0.14em]">Open now</p><h2 class="mt-2 font-serif text-3xl italic">Tonight</h2></span>${CHEVRON}</a><a href="#/${city}/top" class="guide-card home-shortcut"><span class="home-shortcut-copy"><p class="text-xs font-bold uppercase tracking-[0.14em]">Ranked</p><h2 class="mt-2 font-serif text-3xl italic">Top 25</h2></span>${CHEVRON}</a></section><p class="mt-8"><a href="#/${city}/guides" class="btn btn-coral">Browse all guides</a></p></div></div>`
}

const CRITICAL_CSS = `/* City-home first paint: enough color and type to show the hero before the main stylesheet.
   Same system type as the app (index.css --font-serif), so the React page that replaces this paints
   the same sizes: no font swap, no larger text block, and no late Largest Contentful Paint. */
html[data-prerender]{--color-cream:#eee3d6;--color-navy:#141f4d;--color-ink:#181818;--color-coral:#ff5330;--color-card:#fffaf3;--gutter:12px;--card-pad:16px;--icon-md:24px;--hit:44px;--header-offset:4.75rem}
html[data-prerender] body{margin:0;background:var(--status-bar,#141f4d);color:var(--color-ink);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif}
main.pre-landing,main.pre-top,main.pre-place,main.pre-home,.pre-home-city,.pre-top-r{display:none}
html[data-prerender='1'] main.pre-landing{display:flex;flex-direction:column}
html[data-prerender='top'] main.pre-top{display:block}
html[data-prerender='place'] main.pre-place{display:block}
html[data-prerender='home'] main.pre-home{display:block}
html[data-prerender='home'][data-area='seattle'] .pre-home-city[data-city='seattle'],
html[data-prerender='home'][data-area='eastside'] .pre-home-city[data-city='eastside'],
html[data-prerender='home'][data-area='la'] .pre-home-city[data-city='la'],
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
html[data-prerender='home'][data-area='pullman'] .pre-home-city[data-city='pullman'],
html[data-prerender='home'][data-area='moscow'] .pre-home-city[data-city='moscow']{display:block}
html[data-prerender='home'] .hero{background:radial-gradient(42rem 22rem at 100% -2rem,rgb(255 83 48 / .22),transparent 58%),linear-gradient(180deg,#141f4d 0%,#141f4d 12rem,#10183c 100%);color:#fffaf3;border-bottom-left-radius:32px;border-bottom-right-radius:32px}
html[data-prerender='home'][data-area='pullman'] .hero{background:linear-gradient(160deg,#981e32 0%,#7a1828 62%,#4d5054 100%)}
html[data-prerender='home'] .hero-copy{padding-top:calc(var(--header-offset) + 1.15rem);padding-bottom:2.75rem}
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
  const block = `${start}${inner}${end}`
  if (html.includes(start) && html.includes(end)) return replaceBlock(html, start, end, inner)
  const needle = '</main></div>\n    <script type="module"'
  if (!html.includes(needle)) throw new Error('index.html root close not found')
  return html.replace(needle, `</main>${block}</div>\n    <script type="module"`)
}

const lists = featuredSlugsFromSource(read('src/components/SmartResults.tsx'))
const featured = homeFeatured(lists)
if ((featured.eastside ?? []).some((guide) => guide.slug === 'eastside-date-night')) {
  throw new Error('Eastside date night must stay off the home featured list')
}
const bellevue = featured.eastside.find((guide) => guide.slug === 'bellevue')
if (!bellevue || bellevue.count !== 17) throw new Error('Bellevue Essentials must be 17 places on the Eastside home')

const ts = `import type { CityId } from '../lib/city.ts'\n\nexport type HomeFeaturedGuide = {\n  slug: string\n  title: string\n  count: number\n}\n\nexport const HOME_FEATURED: Record<CityId, HomeFeaturedGuide[]> = ${JSON.stringify(featured, null, 2)}\n`
writeFileSync(join(root, 'src/content/home-featured.ts'), ts)

const shells = Object.entries(AREA_NAME)
  .map(([city, name]) => cityShell(city, name, featured[city]))
  .join('')
const homeMain = `<main class="home-main outline-none pre-home" aria-hidden="true">${shells}</main>`
let html = read('index.html')
html = upsertHeadStyle(html)
html = upsertHomeShell(html, homeMain)
writeFileSync(join(root, 'index.html'), html)

console.log(`home prerender ok (${Object.keys(featured).length} cities)`)
