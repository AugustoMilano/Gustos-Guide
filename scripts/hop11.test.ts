import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { closedByDate, withCloseDate } from '../src/lib/close-date.ts'
import { isCrawler, sharePage } from '../functions/_lib/share.ts'

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

// Date-based closing, read on Pacific time.
assert.equal(closedByDate('2027-01-24', new Date('2027-01-23T20:00:00-08:00')), false)
assert.equal(closedByDate('2027-01-24', new Date('2027-01-24T00:30:00-08:00')), true)
assert.equal(closedByDate(undefined), false)
assert.equal(withCloseDate({ closesOn: '2027-01-01' }, new Date('2027-02-01T12:00:00Z')).closed, true)
assert.equal(withCloseDate({ closesOn: '2999-01-01' }).closed, undefined)

// Denver/Boulder and Chicago: Apple Maps data only, scores blank, no photos, every price has a cited source.
const ledger = json('../data/price-sources-2026-12-14.json')
const byId = new Map<string, { source?: string; price?: number }>(ledger.places.map((row: { id: string }) => [row.id, row]))
// HOP-13 (Dec 14, 2026): Yelp prices for places Apple Maps left unpriced.
for (const row of json('../data/price-sources-2026-12-14-yelp.json').places) if (row.price != null) byId.set(row.id, row)
// HOP-18 (Dec 14, 2026): approved round-2 prices, including medium-confidence ones.
for (const row of json('../data/price-sources-2026-12-14-round2.json').places) if (row.price != null) byId.set(row.id, row)
const seen = new Set<string>()
for (const file of ['denver', 'chicago']) {
  const catalog = json('../src/content/' + file + '.json')
  assert.ok(catalog.places.length > 40, file + ' has places')
  for (const place of catalog.places) {
    assert.ok(!seen.has(place.id), 'duplicate ' + place.id)
    seen.add(place.id)
    assert.equal(place.city, file)
    assert.equal(place.gustoScore, null, place.id + ' score stays blank')
    assert.ok((place.photos ?? []).every((photo: { isIllustration?: boolean }) => photo.isIllustration), place.id + ' has no photos')
    assert.ok(Number.isFinite(place.lat) && Number.isFinite(place.lng), place.id + ' coords')
    if (place.price) {
      // Dec 23, 2026 verified sweep: CAVA gained a catalog price with no new ledger row.
      if (place.id === 'cava-denver') {
        assert.equal(place.price, 1, 'cava-denver verified price')
        continue
      }
      const row = byId.get(place.id)
      assert.ok(row?.source, place.id + ' price needs a ledger source')
      assert.equal(row.price, place.price, place.id + ' ledger price matches')
    }
  }
}

// Clean share links: crawlers get the OG page, people get a redirect into the hash route.
const page = '<!doctype html><meta property="og:title" content="X"><meta http-equiv="refresh" content="0; url=https://gustosguide.com/#/place/abc">'
const env = { ASSETS: { fetch: async (url: Request | string | URL) => String(url).endsWith('/share/place/abc/') ? new Response(page) : new Response('no', { status: 404 }) } }
assert.ok(isCrawler('Mozilla/5.0 (compatible; Twitterbot/1.0)'))
assert.ok(isCrawler('facebookexternalhit/1.1'))
assert.ok(isCrawler('Slackbot-LinkExpanding 1.0'))
assert.ok(!isCrawler('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'))
const bot = await sharePage(new Request('https://gustosguide.com/p/abc', { headers: { 'user-agent': 'Twitterbot/1.0' } }), env, 'place', 'abc')
assert.equal(bot.status, 200)
assert.match(await bot.text(), /og:title/)
const human = await sharePage(new Request('https://gustosguide.com/p/abc', { headers: { 'user-agent': 'Mozilla/5.0 Safari' } }), env, 'place', 'abc')
assert.equal(human.status, 302)
assert.equal(human.headers.get('location'), 'https://gustosguide.com/#/place/abc')
assert.equal((await sharePage(new Request('https://gustosguide.com/p/nope'), env, 'place', 'nope')).status, 404)
// Merged listings: the old id serves the listing that replaced it.
const aliasEnv = { ASSETS: { fetch: async (url: Request | string | URL) => String(url).endsWith('/share/place/bar-sabine/') ? new Response(page.replace('#/place/abc', '#/place/bar-sabine')) : new Response('no', { status: 404 }) } }
const merged = await sharePage(new Request('https://gustosguide.com/p/sabine', { headers: { 'user-agent': 'Mozilla/5.0 Safari' } }), aliasEnv, 'place', 'sabine')
assert.equal(merged.status, 302)
assert.equal(merged.headers.get('location'), 'https://gustosguide.com/#/place/bar-sabine')
assert.equal((await sharePage(new Request('https://gustosguide.com/p/..%2Fx'), env, 'place', '../x')).status, 404)
console.log('hop11 ok')
