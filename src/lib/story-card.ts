import { cuisineLabel } from './cuisine-label.ts'
import { forkSvg, type ForkMetal } from './fork-mark.ts'

const W = 1080
const H = 1920
const NAVY = '#141f4d'
const CREAM = '#fffaf3'
const CREAM_DIM = '#eee3d6'
const CORAL = '#ff5330'
const INK = '#181818'
const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif'

export type StoryPlace = {
  name: string
  neighborhood: string
  cuisine?: string
  photoUrl?: string
  credit?: string
  license?: string
  score: number | null
  award: { rank: number; metal: ForkMetal } | null
}

export type StoryItem = {
  name: string
  neighborhood: string
  score: number | null
  metal: ForkMetal | null
}

const forkCache = new Map<string, HTMLImageElement>()

async function loadFonts() {
  await document.fonts.ready
}

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const image = new Image()
    if (/^https?:/i.test(url) && !url.startsWith(location.origin)) image.crossOrigin = 'anonymous'
    image.src = url
    await image.decode()
    return image
  } catch {
    return null
  }
}

async function loadFork(metal: ForkMetal, gem: boolean): Promise<HTMLImageElement> {
  const key = `${metal}:${gem ? 1 : 0}`
  const cached = forkCache.get(key)
  if (cached) return cached
  const svg = forkSvg(metal, { id: key.replace(/[^a-z0-9]/gi, ''), gem })
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const image = new Image()
  image.src = url
  await image.decode()
  forkCache.set(key, image)
  return image
}

function canvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const node = document.createElement('canvas')
  node.width = W
  node.height = H
  const ctx = node.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  return { canvas: node, ctx }
}

function blobOf(node: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    node.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not draw the story'))), 'image/png')
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let next = text
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1)
  return `${next}…`
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > max && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, radius: number) {
  const scale = Math.max(w / image.width, h / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
  const fade = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h)
  fade.addColorStop(0, 'rgba(20, 31, 77, 0)')
  fade.addColorStop(1, 'rgba(20, 31, 77, 0.55)')
  ctx.fillStyle = fade
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

function frame(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(238, 227, 214, 0.28)'
  ctx.lineWidth = 2
  roundRect(ctx, 36, 36, W - 72, H - 72, 28)
  ctx.stroke()
  ctx.fillStyle = CREAM
  ctx.font = `600 64px ${SANS}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText("Gusto's Guide", 84, 148)
  ctx.fillStyle = CORAL
  ctx.fillRect(84, 172, 92, 8)
}

async function drawFork(ctx: CanvasRenderingContext2D, metal: ForkMetal, gem: boolean, x: number, y: number, w: number) {
  const image = await loadFork(metal, gem)
  ctx.drawImage(image, x, y, w, w)
}

export async function renderPlaceStory(place: StoryPlace): Promise<Blob> {
  await loadFonts()
  const { canvas: node, ctx } = canvas()
  frame(ctx)
  const photo = place.photoUrl ? await loadImage(place.photoUrl) : null
  const x = 84
  const y = 214
  const w = W - 168
  const h = 860
  if (photo) {
    cover(ctx, photo, x, y, w, h, 32)
  } else {
    ctx.save()
    roundRect(ctx, x, y, w, h, 32)
    ctx.clip()
    ctx.fillStyle = '#0c1438'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = 'rgba(255, 250, 243, 0.14)'
    ctx.font = `600 180px ${SANS}`
    ctx.textAlign = 'center'
    const mark = (place.cuisine ? cuisineLabel(place.cuisine) : '') || place.neighborhood || 'Gusto'
    ctx.fillText(mark.slice(0, 18), W / 2, y + h / 2)
    ctx.restore()
  }
  if (place.award) {
    const size = 176
    const bx = x + w - size - 28
    const by = y + h - size - 28
    ctx.save()
    ctx.fillStyle = 'rgba(255, 250, 243, 0.94)'
    ctx.beginPath()
    ctx.arc(bx + size / 2, by + size / 2, size / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    await drawFork(ctx, place.award.metal, place.award.rank === 1, bx + 24, by + 18, size - 64)
    ctx.fillStyle = place.award.metal === 'navy' ? INK : NAVY
    ctx.font = `650 22px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(place.award.metal === 'navy' ? 'Top 25' : `#${place.award.rank}`, bx + size / 2, by + size - 30)
    ctx.textAlign = 'left'
  }

  let cursor = y + h + 86
  ctx.fillStyle = CREAM
  ctx.textAlign = 'left'
  ctx.font = `600 92px ${SANS}`
  let nameLines = wrap(ctx, place.name, w)
  if (nameLines.length > 3) {
    ctx.font = `600 72px ${SANS}`
    nameLines = wrap(ctx, place.name, w).slice(0, 3)
  }
  for (const line of nameLines.slice(0, 3)) {
    ctx.fillText(line, x, cursor)
    cursor += nameLines.length > 2 ? 78 : 96
  }
  if (place.neighborhood) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 28px ${SANS}`
    ctx.fillText(place.neighborhood, x, cursor + 8)
    cursor += 64
  }
  if (typeof place.score === 'number') {
    ctx.fillStyle = CORAL
    ctx.font = `650 22px ${SANS}`
    ctx.fillText("Gusto's score", x, cursor + 12)
    ctx.fillStyle = CREAM
    ctx.font = `600 128px ${SANS}`
    ctx.fillText(place.score.toFixed(1), x, cursor + 132)
  }
  const credit = place.credit && place.credit !== 'Illustration' ? `Photo · ${place.credit}${place.license ? ` · ${place.license}` : ''}` : ''
  ctx.fillStyle = 'rgba(238, 227, 214, 0.72)'
  ctx.font = `500 22px ${SANS}`
  if (credit) {
    const line = credit.length > 78 ? `${credit.slice(0, 76)}…` : credit
    ctx.fillText(line, x, H - 148)
  }
  ctx.fillStyle = CORAL
  ctx.font = `650 32px ${SANS}`
  ctx.fillText('gustosguide.com', x, H - 88)
  return blobOf(node)
}

export async function renderGuideStory(guide: { title: string; items: StoryItem[] }): Promise<Blob> {
  await loadFonts()
  const { canvas: node, ctx } = canvas()
  frame(ctx)
  ctx.fillStyle = CREAM_DIM
  ctx.font = `650 22px ${SANS}`
  ctx.fillText('A guide', 84, 230)
  ctx.fillStyle = CREAM
  ctx.font = `600 84px ${SANS}`
  const titleLines = wrap(ctx, guide.title, 900).slice(0, 3)
  let cursor = 320
  for (const line of titleLines) {
    ctx.fillText(line, 84, cursor)
    cursor += 92
  }
  cursor += 24
  const items = guide.items.slice(0, 8)
  if (!items.length) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `600 48px ${SANS}`
    ctx.fillText('Nothing listed yet.', 84, cursor + 40)
  }
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    const rowY = cursor
    ctx.fillStyle = 'rgba(255, 250, 243, 0.08)'
    roundRect(ctx, 84, rowY, W - 168, 112, 18)
    ctx.fill()
    const forkSize = 72
    const right = W - 108
    const forkX = right - forkSize
    const scoreRight = item.metal ? forkX - 18 : right
    ctx.fillStyle = CORAL
    ctx.font = `600 48px ${SANS}`
    ctx.textAlign = 'left'
    ctx.fillText(String(index + 1), 112, rowY + 72)
    ctx.font = `600 40px ${SANS}`
    const nameMax = scoreRight - (typeof item.score === 'number' ? 130 : 24) - 176
    const name = fit(ctx, item.name, Math.max(180, nameMax))
    ctx.fillStyle = CREAM
    ctx.fillText(name, 176, rowY + 50)
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 18px ${SANS}`
    ctx.fillText(fit(ctx, item.neighborhood, Math.max(180, nameMax)), 176, rowY + 84)
    if (typeof item.score === 'number') {
      ctx.fillStyle = CREAM
      ctx.font = `600 44px ${SANS}`
      ctx.textAlign = 'right'
      ctx.fillText(item.score.toFixed(1), scoreRight, rowY + 74)
      ctx.textAlign = 'left'
    }
    if (item.metal) {
      await drawFork(ctx, item.metal, item.metal === 'gold', forkX, rowY + 20, forkSize)
    }
    cursor += 128
  }
  if (guide.items.length > 8) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 24px ${SANS}`
    ctx.fillText(`and ${guide.items.length - 8} more`, 84, Math.min(cursor + 20, H - 150))
  }
  ctx.fillStyle = CORAL
  ctx.font = `650 32px ${SANS}`
  ctx.fillText('gustosguide.com', 84, H - 88)
  return blobOf(node)
}

export type TopStoryRow = { rank: number; name: string; neighborhood: string; score: number }

/** A city's Top 10 as one tall card: ranked places with their Gusto's Score. */
export async function renderTopStory(top: { city: string; rows: TopStoryRow[] }): Promise<Blob> {
  await loadFonts()
  const { canvas: node, ctx } = canvas()
  frame(ctx)
  ctx.fillStyle = CREAM_DIM
  ctx.font = `650 22px ${SANS}`
  ctx.fillText("GOLDEN FORK · RANKED BY GUSTO'S SCORE", 84, 230)
  ctx.fillStyle = CREAM
  ctx.font = `600 96px ${SANS}`
  const titleLines = wrap(ctx, `${top.city} Top 10`, 912).slice(0, 2)
  let cursor = 334
  for (const line of titleLines) {
    ctx.fillText(line, 84, cursor)
    cursor += 104
  }
  cursor += 12
  const rows = top.rows.slice(0, 10)
  const rowH = 118
  const gap = 12
  const metals: ForkMetal[] = ['gold', 'silver', 'bronze']
  for (const row of rows) {
    const y = cursor
    ctx.fillStyle = row.rank <= 3 ? 'rgba(255, 250, 243, 0.14)' : 'rgba(255, 250, 243, 0.07)'
    roundRect(ctx, 84, y, W - 168, rowH, 18)
    ctx.fill()
    ctx.textAlign = 'left'
    ctx.fillStyle = CORAL
    ctx.font = `700 52px ${SANS}`
    ctx.fillText(String(row.rank), 112, y + 78)
    const right = W - 112
    const metal = row.rank <= 3 ? metals[row.rank - 1] : null
    const forkSize = 64
    const scoreRight = metal ? right - forkSize - 16 : right
    ctx.font = `700 46px ${SANS}`
    ctx.textAlign = 'right'
    ctx.fillStyle = CREAM
    ctx.fillText(row.score.toFixed(1), scoreRight, y + 76)
    ctx.textAlign = 'left'
    const nameX = 196
    const nameMax = scoreRight - 120 - nameX
    ctx.font = `600 40px ${SANS}`
    ctx.fillStyle = CREAM
    ctx.fillText(fit(ctx, row.name, nameMax), nameX, y + 54)
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 20px ${SANS}`
    ctx.fillText(fit(ctx, row.neighborhood.toUpperCase(), nameMax), nameX, y + 90)
    if (metal) await drawFork(ctx, metal, metal === 'gold', right - forkSize, y + (rowH - forkSize) / 2, forkSize)
    cursor += rowH + gap
  }
  if (!rows.length) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `600 48px ${SANS}`
    ctx.fillText('No scores yet.', 84, cursor + 40)
  }
  ctx.fillStyle = CREAM_DIM
  ctx.font = `650 24px ${SANS}`
  ctx.textAlign = 'left'
  ctx.fillText("Gusto's Score, out of 10", 84, H - 140)
  ctx.fillStyle = CORAL
  ctx.font = `650 36px ${SANS}`
  ctx.fillText('gustosguide.com', 84, H - 88)
  return blobOf(node)
}

export type ListCardRow = { name: string; neighborhood: string; score: number | null }

/** Any of the reader's own guides as one tall card, same frame and rows as the Top 10 card. Scores show only where the guide has them. */
export async function renderListCard(list: { title: string; byline?: string; rows: ListCardRow[] }): Promise<Blob> {
  await loadFonts()
  const { canvas: node, ctx } = canvas()
  frame(ctx)
  ctx.fillStyle = CREAM_DIM
  ctx.font = `650 22px ${SANS}`
  ctx.fillText((list.byline ? list.byline : 'A GUIDE ON GUSTO’S GUIDE').toUpperCase(), 84, 230)
  ctx.fillStyle = CREAM
  ctx.font = `600 96px ${SANS}`
  const titleLines = wrap(ctx, list.title, 912).slice(0, 2)
  let cursor = 334
  for (const line of titleLines) {
    ctx.fillText(line, 84, cursor)
    cursor += 104
  }
  cursor += 12
  const rows = list.rows.slice(0, 10)
  const rowH = 118
  const gap = 12
  rows.forEach((row, index) => {
    const y = cursor + index * (rowH + gap)
    ctx.fillStyle = 'rgba(255, 250, 243, 0.08)'
    roundRect(ctx, 84, y, W - 168, rowH, 18)
    ctx.fill()
    ctx.textAlign = 'left'
    ctx.fillStyle = CORAL
    ctx.font = `700 52px ${SANS}`
    ctx.fillText(String(index + 1), 112, y + 78)
    const right = W - 112
    if (typeof row.score === 'number') {
      ctx.font = `700 46px ${SANS}`
      ctx.textAlign = 'right'
      ctx.fillStyle = CREAM
      ctx.fillText(row.score.toFixed(1), right, y + 76)
      ctx.textAlign = 'left'
    }
    const nameX = 196
    const nameMax = right - (typeof row.score === 'number' ? 120 : 0) - nameX
    ctx.font = `600 40px ${SANS}`
    ctx.fillStyle = CREAM
    ctx.fillText(fit(ctx, row.name, nameMax), nameX, y + 54)
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 20px ${SANS}`
    ctx.fillText(fit(ctx, row.neighborhood.toUpperCase(), nameMax), nameX, y + 90)
  })
  cursor += rows.length * (rowH + gap)
  if (!rows.length) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `600 48px ${SANS}`
    ctx.fillText('Nothing listed yet.', 84, cursor + 40)
  }
  if (list.rows.length > rows.length) {
    ctx.fillStyle = CREAM_DIM
    ctx.font = `650 24px ${SANS}`
    ctx.fillText(`and ${list.rows.length - rows.length} more`, 84, Math.min(cursor + 24, H - 150))
  }
  ctx.fillStyle = CORAL
  ctx.font = `650 36px ${SANS}`
  ctx.textAlign = 'left'
  ctx.fillText('gustosguide.com', 84, H - 88)
  return blobOf(node)
}
