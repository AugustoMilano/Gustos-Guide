import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

const photos = new URL('../public/photos/', import.meta.url)
const featured = readFileSync(new URL('../src/content/home-featured.ts', import.meta.url), 'utf8')
const guidePage = readFileSync(new URL('../src/pages/GuidePage.tsx', import.meta.url), 'utf8')
const home = readFileSync(new URL('../src/pages/HomePage.tsx', import.meta.url), 'utf8')
const native = readFileSync(new URL('../ios-native/GustosGuideKit/Sources/GustosGuideKit/Formatters.swift', import.meta.url), 'utf8')

test('Pike Place Market Essentials cover keeps card sizes and adds high-res variants', () => {
  for (const file of [
    'guide-pike-place.jpg',
    'guide-pike-place.400.webp',
    'guide-pike-place.720.webp',
    'guide-pike-place.1200.webp',
    'guide-pike-place.1600.webp',
    'guide-pike-place.2400.webp',
    'guide-pike-place.1600.jpg',
    'guide-pike-place.2400.jpg',
  ]) {
    assert.ok(existsSync(new URL(file, photos)), file)
    assert.ok(statSync(new URL(file, photos)).size > 1000, file)
  }
  const master = readFileSync(new URL('guide-pike-place.jpg', photos))
  assert.equal(master[0], 0xff)
  assert.equal(master[1], 0xd8)
  assert.equal(master.includes(Buffer.from('Exif')), false)
  assert.equal(master.includes(Buffer.from('GPSLatitude')), false)
  assert.match(featured, /guide-pike-place\.1600\.webp\?v=2 1600w/)
  assert.match(featured, /guide-pike-place\.2400\.webp\?v=2 2400w/)
  assert.match(guidePage, /photo\.srcSet/)
  assert.match(home, /guide\.photo\.srcSet/)
  assert.match(native, /stem == "guide-pike-place" \? \[1600, 1200, 720, 400\]/)
})
