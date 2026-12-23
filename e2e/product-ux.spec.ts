import { expect, test } from './fixtures'

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
] as const

const SCHEMES = ['light', 'dark'] as const

function watchErrors(page: import('@playwright/test').Page) {
  const issues: string[] = []
  page.on('pageerror', (error) => issues.push(String(error)))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    // Vite does not serve the Pages Function; the night page falls back to the keyword planner.
    if (/Failed to load resource: the server responded with a status of 404/.test(text)) return
    issues.push(text)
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

async function openExploreList(page: import('@playwright/test').Page) {
  await page.goto('/#/seattle/explore')
  await page.locator('.explore-list').waitFor()
  const listToggle = page.getByRole('button', { name: 'List', exact: true })
  if (await listToggle.isVisible()) await listToggle.click()
  await expect(page.getByRole('group', { name: 'Sort places' })).toBeVisible()
}

for (const viewport of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    test.describe(`${viewport.name} ${scheme}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height }, colorScheme: scheme })

      test('support page is a live help document', async ({ page }) => {
        const issues = watchErrors(page)
        await page.goto('/support', { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('heading', { level: 1, name: 'Support' })).toBeVisible()
        await expect(page.getByText('Near me asks for your location only when you tap it.')).toBeVisible()
        await expect(page.getByText('hello@gustosguide.com').first()).toBeVisible()
        await expect(page.getByRole('link', { name: '/privacy/' })).toBeVisible()
        expect(issues, issues.join('\n')).toEqual([])
      })

      test('explore sort control reorders the list', async ({ page }) => {
        const issues = watchErrors(page)
        await openExploreList(page)
        const score = page.getByRole('button', { name: "Gusto's Score, highest first" })
        await expect(score).toBeVisible()
        const box = await score.boundingBox()
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
        await score.click()
        await expect(score).toHaveAttribute('aria-pressed', 'true')
        const scores = await page.locator('.explore-card .score-badge-sm strong').allTextContents()
        const numeric = scores.map((text) => Number(text)).filter((value) => Number.isFinite(value))
        for (let i = 1; i < numeric.length; i += 1) expect(numeric[i]).toBeLessThanOrEqual(numeric[i - 1])
        const firstUnrated = scores.findIndex((text) => text.includes('—') || text.trim() === '')
        const lastRated = scores.reduce((last, text, index) => (Number.isFinite(Number(text)) ? index : last), -1)
        if (firstUnrated >= 0 && lastRated >= 0) expect(lastRated).toBeLessThan(firstUnrated)

        await page.getByRole('button', { name: 'Price, lowest first' }).click()
        await expect(page.getByRole('button', { name: 'Price, lowest first' })).toHaveAttribute('aria-pressed', 'true')
        await page.getByRole('button', { name: 'Price, lowest first' }).click()
        await expect(page.getByRole('button', { name: 'Price, highest first' })).toHaveAttribute('aria-pressed', 'true')

        await page.getByRole('button', { name: 'Newest, most recently added first' }).click()
        await expect(page.getByRole('button', { name: 'Newest, most recently added first' })).toHaveAttribute('aria-pressed', 'true')

        await page.getByRole('button', { name: 'Distance, closest first' }).click()
        await expect(page.getByRole('status').filter({ hasText: /location|usual order|too far/i })).toBeVisible({ timeout: 12_000 })
        expect(issues, issues.join('\n')).toEqual([])
      })

      test('recently viewed stays hidden until a place is opened, then opens that place', async ({ page }) => {
        const issues = watchErrors(page)
        await page.goto('/#/seattle')
        await expect(page.getByRole('heading', { name: 'Recently viewed' })).toHaveCount(0)
        await page.goto('/#/seattle/place/canlis')
        await expect(page.getByRole('heading', { level: 1, name: 'Canlis' })).toBeVisible()
        await expect.poll(() => page.evaluate(() => localStorage.getItem('gusto.recent-places'))).toContain('canlis')
        await page.goto('/#/seattle')
        const row = page.getByRole('region', { name: 'Recently viewed' })
        await expect(row).toBeVisible()
        await row.getByRole('link', { name: /Canlis/ }).click()
        await expect(page).toHaveURL(/\/seattle\/place\/canlis$/)
        expect(issues, issues.join('\n')).toEqual([])
      })

      test('a generated night plan can be shared and restored from the URL', async ({ page, context, browserName }) => {
        const issues = watchErrors(page)
        if (browserName === 'chromium') {
          await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        }
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
        })
        await page.goto('/#/seattle/night')
        await page.locator('#night-query').fill('cozy ramen near Capitol Hill under $$')
        await page.locator('main').getByRole('button', { name: 'Plan it' }).click()
        const stops = page.locator('[data-night-stop]')
        await expect(stops.first()).toBeVisible()
        const names = await stops.locator('.font-serif').allTextContents()
        expect(names.length).toBeGreaterThan(0)
        await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'Share', exact: true }).click()
        if (browserName === 'chromium') {
          await expect(page.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible()
          const copied = await page.evaluate(() => navigator.clipboard.readText())
          expect(copied).toMatch(/\/seattle\/night\?/)
          expect(copied).toMatch(/stops=/)
          const hash = copied.slice(copied.indexOf('#'))
          await page.goto(`/${hash}`)
        } else {
          const hrefs = await stops.evaluateAll((nodes) => nodes.map((node) => (node as HTMLAnchorElement).getAttribute('href') ?? ''))
          const ids = hrefs.map((href) => href.split('/place/')[1]).filter(Boolean)
          await page.goto(`/#/seattle/night?stops=${ids.join(',')}&mode=list`)
        }
        await expect(page.locator('[data-night-stop]').first()).toBeVisible()
        const restored = await page.locator('[data-night-stop] .font-serif').allTextContents()
        expect(restored).toEqual(names)
        expect(issues, issues.join('\n')).toEqual([])
      })
    })
  }
}
