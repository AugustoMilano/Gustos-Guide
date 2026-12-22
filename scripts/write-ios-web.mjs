// Copies dist/ into dist-ios/, the folder the iOS app bundles. Catalog photos, OG cards, and share
// pages stay on gustosguide.com (about 790 MB); the app's file handler fetches and caches any file
// it does not ship (ios/App/App/RemoteFallbackHandler.swift).
import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const src = 'dist'
const out = 'dist-ios'
const REMOTE = new Set(['photos', 'og', 'share', 'sitemap.xml', 'robots.txt', '_headers', '_redirects', 'sw.js', 'hop.htm', 'hop.js'])

if (!existsSync(join(src, 'index.html'))) {
  console.error('write-ios-web: run npm run build first')
  process.exit(1)
}

rmSync(out, { recursive: true, force: true })
cpSync(src, out, {
  recursive: true,
  filter: (path) => !REMOTE.has(relative(src, path).split('/')[0]),
})

const size = (path) => {
  const info = statSync(path)
  if (!info.isDirectory()) return info.size
  return readdirSync(path).reduce((total, name) => total + size(join(path, name)), 0)
}
console.log(`write-ios-web: ${out}/ is ${(size(out) / 1048576).toFixed(1)} MB`)
