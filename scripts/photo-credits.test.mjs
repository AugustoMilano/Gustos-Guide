import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('photo credits page lists catalog attributions and skips house art', () => {
  const built = spawnSync(process.execPath, ['scripts/write-photo-credits.mjs'], { cwd: root, encoding: 'utf8' })
  assert.equal(built.status, 0, built.stderr || built.stdout)
  const html = readFileSync(join(root, 'public/photo-credits/index.html'), 'utf8')
  assert.match(html, /<h1>Photo credits<\/h1>/)
  assert.match(html, /Daniel Schwen/)
  assert.match(html, /Market Grill/)
  assert.match(html, /Sharon Mollerus/)
  assert.match(html, /https:\/\/www.flickr.com\/photos\/adactio\/13628690135\//)
  assert.match(html, /Palace Kitchen/)
  assert.match(html, /Joe Mabel/)
  assert.match(html, /Salumi/)
  assert.match(html, /Ryan Snyder/)
  assert.doesNotMatch(html, /Photo by Gusto/)
  assert.doesNotMatch(html, />Illustration</)
  const footer = readFileSync(join(root, 'src/components/Footer.tsx'), 'utf8')
  assert.match(footer, /href="\/photo-credits\/"/)
  assert.doesNotMatch(footer, /<details className="photo-credits">/)
})
