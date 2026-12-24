import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const duo = readFileSync(new URL('../src/lib/duo.ts', import.meta.url), 'utf8')

test('folded Duo rules cover Safari 382px and keep footer pads', () => {
  assert.match(css, /@media \(max-width: 480px\) and \(max-height: 700px\)/)
  assert.doesNotMatch(css, /@media \(min-width: 440px\) and \(max-width: 480px\) and \(max-height: 700px\)/)
  assert.match(css, /main#main:not\(\.explore-shell\):not\(\.city-picker\):not\(:has\(\+ \.site-footer\)\)/)
  assert.match(css, /main#main\.city-picker \{ padding-bottom: var\(--space-6\); \}/)
})

test('crease modal shift is limited to split viewports or native Duo', () => {
  assert.match(css, /@media \(horizontal-viewport-segments: 2\)/)
  assert.doesNotMatch(css, /@media not all and \(horizontal-viewport-segments: 2\)/)
  assert.match(css, /html\[data-duo='unfolded-landscape'\] div:has\(> \.modal-backdrop\)/)
  assert.doesNotMatch(css, /@media \(min-width: 900px\) and \(max-width: 980px\)/)
})

test('native Duo fallback skips large iPhone landscape and split viewports', () => {
  assert.match(duo, /width >= 920 && width <= 980 && height >= 600 && height <= 720/)
  assert.match(duo, /if \(!segmented && nativeDuo\) document\.documentElement\.dataset\.duo = 'unfolded-landscape'/)
  assert.doesNotMatch(duo, /if \(segmented \|\| nativeDuo\)/)
})
