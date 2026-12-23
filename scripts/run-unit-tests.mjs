// Run every scripts/*.test.mjs and scripts/*.test.ts file. These checks stay
// offline: they read the repo, not the network, and they need no secrets.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeSlimCatalog } from './write-slim-catalog.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const scriptsDir = join(root, 'scripts')

writeSlimCatalog()

const files = readdirSync(scriptsDir)
  .filter((name) => name.endsWith('.test.mjs') || name.endsWith('.test.ts'))
  .sort()

if (files.length === 0) {
  console.error('no scripts/*.test.* files found')
  process.exit(1)
}

let failed = 0
const started = Date.now()
for (const name of files) {
  const file = join('scripts', name)
  const args = name.endsWith('.ts') ? ['--experimental-strip-types', file] : [file]
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    env: process.env,
  })
  const ok = result.status === 0
  if (!ok) failed += 1
  const mark = ok ? 'ok' : 'FAIL'
  console.log(`${mark} ${file}`)
  if (!ok) {
    if (result.stdout) process.stdout.write(result.stdout)
    if (result.stderr) process.stderr.write(result.stderr)
    if (result.error) console.error(result.error)
  }
}

const elapsed = ((Date.now() - started) / 1000).toFixed(2)
console.log(`scripts unit tests: ${files.length} files, ${files.length - failed} passed, ${failed} failed, ${elapsed}s`)
if (failed) process.exit(1)
