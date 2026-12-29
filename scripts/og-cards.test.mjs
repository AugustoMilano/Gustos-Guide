import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('area Open Graph cards stay dedicated and Santa Monica omits Marina del Rey', () => {
  const sitemap = readFileSync(new URL('./write-sitemap.mjs', import.meta.url), 'utf8')
  const share = readFileSync(new URL('./write-share-pages.mjs', import.meta.url), 'utf8')
  const home = readFileSync(new URL('../src/pages/HomePage.tsx', import.meta.url), 'utf8')
  assert.match(sitemap, /id: 'santamonica', name: 'Santa Monica & Venice', detail: 'Santa Monica and Venice'/)
  assert.match(sitemap, /id: 'beverlyhills'/)
  assert.match(sitemap, /id: 'malibu'/)
  assert.match(sitemap, /id: 'cambridge'/)
  assert.doesNotMatch(sitemap, /Marina del Rey/)
  assert.match(share, /\['santamonica', 'Santa Monica & Venice', 'Santa Monica and Venice'\]/)
  assert.doesNotMatch(share, /Marina del Rey/)
  assert.match(home, /cityOgCard\(city\)/)
})
