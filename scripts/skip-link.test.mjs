import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const files = [
  '../src/index.css',
  '../index.html',
  '../scripts/write-home-prerender.mjs',
]

test('skip link stays hidden during overscroll and appears on keyboard focus', () => {
  for (const file of files) {
    const src = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.match(src, /clip-path:\s*inset\(50%\)/)
    assert.match(src, /opacity:\s*0/)
    assert.match(src, /pointer-events:\s*none/)
    assert.match(src, /:focus-visible/)
    assert.doesNotMatch(src, /translateY\(-150%\)/)
  }
})
