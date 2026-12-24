import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('app icons keep the coral G centered within 1 px', () => {
  const result = spawnSync('python3', ['-c', `
from PIL import Image
import struct
from io import BytesIO

def coral_bbox(im):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 20 and r > 180 and 40 < g < 140 and b < 120:
                minx = min(minx, x); miny = min(miny, y); maxx = max(maxx, x); maxy = max(maxy, y)
    if maxx < 0:
        raise SystemExit('no coral')
    cx = (minx + maxx) / 2
    cy = (miny + maxy) / 2
    return cx, cy, w, h

files = [
    'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
    'public/apple-touch-icon.png',
    'public/icon-192.png',
    'public/icon-192-maskable.png',
    'public/icon-512.png',
    'public/icon-512-maskable.png',
]
for path in files:
    cx, cy, w, h = coral_bbox(Image.open(path))
    dx, dy = abs(cx - w / 2), abs(cy - h / 2)
    if dx > 1 or dy > 1:
        raise SystemExit(f'{path} off center by {dx:.2f},{dy:.2f}')
    print(path, 'ok', round(cx, 2), round(cy, 2))

data = open('public/favicon.ico', 'rb').read()
count = struct.unpack_from('<H', data, 4)[0]
off = 6
for i in range(count):
    w, h, colors, reserved, planes, bpp, size, offset = struct.unpack_from('<BBBBHHII', data, off)
    im = Image.open(BytesIO(data[offset:offset + size]))
    cx, cy, W, H = coral_bbox(im)
    dx, dy = abs(cx - W / 2), abs(cy - H / 2)
    if dx > 1 or dy > 1:
        raise SystemExit(f'favicon.ico frame {i} off center by {dx:.2f},{dy:.2f}')
    off += 16
print('favicon.ico ok')
`], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
})
