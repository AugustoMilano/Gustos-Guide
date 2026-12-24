// Keep the coral G centered on the shipped icons. Decode PNG with zlib so CI
// does not need Pillow.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import test from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

function decodePng(buf) {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  let offset = 8
  let width = 0
  let height = 0
  let color = 0
  const idat = []
  while (offset < buf.length) {
    const size = buf.readUInt32BE(offset)
    const type = buf.subarray(offset + 4, offset + 8).toString('latin1')
    const data = buf.subarray(offset + 8, offset + 8 + size)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      assert.equal(data[8], 8)
      color = data[9]
      assert.equal(data[12], 0)
      assert.ok(color === 2 || color === 6)
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + size
  }
  const bpp = color === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * bpp
  const pixels = Buffer.alloc(height * stride)
  let src = 0
  for (let y = 0; y < height; y += 1) {
    const filter = raw[src]
    src += 1
    const row = y * stride
    const prev = (y - 1) * stride
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? pixels[row + x - bpp] : 0
      const up = y > 0 ? pixels[prev + x] : 0
      const upLeft = y > 0 && x >= bpp ? pixels[prev + x - bpp] : 0
      const value = raw[src + x]
      if (filter === 0) pixels[row + x] = value
      else if (filter === 1) pixels[row + x] = (value + left) & 255
      else if (filter === 2) pixels[row + x] = (value + up) & 255
      else if (filter === 3) pixels[row + x] = (value + Math.floor((left + up) / 2)) & 255
      else if (filter === 4) pixels[row + x] = (value + paeth(left, up, upLeft)) & 255
      else throw new Error(`png filter ${filter}`)
    }
    src += stride
  }
  return { width, height, bpp, pixels }
}

function coralCenter(image) {
  const { width, height, bpp, pixels } = image
  let minx = width
  let miny = height
  let maxx = -1
  let maxy = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * bpp
      const r = pixels[i]
      const g = pixels[i + 1]
      const b = pixels[i + 2]
      const a = bpp === 4 ? pixels[i + 3] : 255
      if (a > 20 && r > 180 && g > 40 && g < 140 && b < 120) {
        if (x < minx) minx = x
        if (y < miny) miny = y
        if (x > maxx) maxx = x
        if (y > maxy) maxy = y
      }
    }
  }
  assert.ok(maxx >= 0, 'coral mark missing')
  return {
    cx: (minx + maxx) / 2,
    cy: (miny + maxy) / 2,
    width,
    height,
  }
}

function assertCentered(label, image) {
  const { cx, cy, width, height } = coralCenter(image)
  const dx = Math.abs(cx - width / 2)
  const dy = Math.abs(cy - height / 2)
  assert.ok(dx <= 1 && dy <= 1, `${label} off center by ${dx.toFixed(2)},${dy.toFixed(2)}`)
}

test('app icons keep the coral G centered within 1 px', () => {
  const files = [
    'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
    'public/apple-touch-icon.png',
    'public/icon-192.png',
    'public/icon-192-maskable.png',
    'public/icon-512.png',
    'public/icon-512-maskable.png',
  ]
  for (const file of files) {
    assertCentered(file, decodePng(readFileSync(join(root, file))))
  }

  const ico = readFileSync(join(root, 'public/favicon.ico'))
  const count = ico.readUInt16LE(4)
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16
    const size = ico.readUInt32LE(entry + 8)
    const offset = ico.readUInt32LE(entry + 12)
    assertCentered(`favicon.ico[${i}]`, decodePng(ico.subarray(offset, offset + size)))
  }
})
