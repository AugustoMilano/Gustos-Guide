import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

test('folded Duo rules skip standard short phones and footer pages', () => {
  assert.match(css, /@media \(min-width: 440px\) and \(max-width: 480px\) and \(max-height: 700px\)/)
  assert.match(css, /main#main:not\(\.explore-shell\):not\(\.city-picker\):not\(:has\(\+ \.site-footer\)\)/)
  assert.doesNotMatch(css, /@media \(max-width: 480px\) and \(max-height: 700px\)/)
})

test('crease modal shift is limited to split viewports or native Duo', () => {
  assert.match(css, /@media \(horizontal-viewport-segments: 2\)/)
  assert.match(css, /html\[data-duo='unfolded-landscape'\] div:has\(> \.modal-backdrop\)/)
  assert.doesNotMatch(css, /@media \(min-width: 900px\) and \(max-width: 980px\)/)
})
