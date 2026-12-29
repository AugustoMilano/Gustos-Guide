import { expect, test } from './fixtures'

const VIEWPORTS = [
  { name: 'iphone', width: 390, height: 844 },
  { name: 'duo-folded', width: 466, height: 678 },
  { name: 'duo-unfolded-landscape', width: 951, height: 669 },
  { name: 'duo-unfolded-portrait', width: 669, height: 951 },
  { name: 'desktop', width: 1280, height: 800 },
] as const

const SCHEMES = ['light', 'dark'] as const

function watchErrors(page: import('@playwright/test').Page) {
  const issues: string[] = []
  page.on('pageerror', (error) => {
    const text = String(error)
    if (/ResizeObserver loop/.test(text)) return
    issues.push(`pageerror ${text.slice(0, 280)}`)
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (/favicon|Download the React DevTools|ResizeObserver/.test(text)) return
    issues.push(`console ${text.slice(0, 280)}`)
  })
  page.on('response', (response) => {
    const url = response.url()
    if (!url.startsWith('http://127.0.0.1:4179')) return
    if (response.status() < 400) return
    if (url.includes('/api/plan-night')) return
    issues.push(`http ${response.status()} ${url.replace('http://127.0.0.1:4179', '')}`)
  })
  return issues
}

async function noHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement
    return Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth
  })
  expect(overflow, `horizontal overflow ${overflow}px`).toBeLessThanOrEqual(1)
}

for (const viewport of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    test.describe(`${viewport.name} ${scheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme: scheme,
      })

      test('photo credits page, footer link, and explore fold resize', async ({ page }) => {
        const issues = watchErrors(page)

        await page.goto('/#/', { waitUntil: 'domcontentloaded' })
        await page.locator('footer a[href="/photo-credits/"]').scrollIntoViewIfNeeded()
        await expect(page.locator('footer a[href="/photo-credits/"]')).toBeVisible()
        await expect(page.locator('footer details.photo-credits')).toHaveCount(0)
        await noHorizontalOverflow(page)

        await page.goto('/photo-credits', { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('heading', { level: 1, name: 'Photo credits' })).toBeVisible()
        await expect(page.getByRole('link', { name: 'Daniel Schwen' }).first()).toBeVisible()
        await expect(page.getByText('Market Grill')).toBeVisible()
        await noHorizontalOverflow(page)

        await page.goto('/photo-credits/', { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('heading', { level: 1, name: 'Photo credits' })).toBeVisible()

        await page.goto('/#/seattle/explore', { waitUntil: 'domcontentloaded' })
        await page.locator('.explore-map, .leaflet-container').first().waitFor({ timeout: 20_000 })
        await expect(page.locator('.leaflet-container')).toBeVisible()
        await noHorizontalOverflow(page)

        if (viewport.name === 'duo-folded') {
          await page.setViewportSize({ width: 951, height: 669 })
          await page.waitForTimeout(250)
          await expect(page.locator('.leaflet-container')).toBeVisible()
          const mapBox = await page.locator('.leaflet-container').boundingBox()
          expect(mapBox?.width ?? 0).toBeGreaterThan(200)
          expect(mapBox?.height ?? 0).toBeGreaterThan(160)
          const tiles = await page.locator('.leaflet-container canvas, .leaflet-tile').count()
          expect(tiles).toBeGreaterThan(0)
          await noHorizontalOverflow(page)
        }

        expect(issues, issues.join('\n')).toEqual([])
      })
    })
  }
}
