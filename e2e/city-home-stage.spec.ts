import { expect, test } from './fixtures'

async function expectCityHome(page: import('@playwright/test').Page, title: string) {
  const hero = page.locator('h1.display', { hasText: title })
  await expect(hero).toBeVisible()
  await expect(page.locator('.site-header')).toHaveClass(/on-hero/)
  await expect(page.locator('main')).toHaveCount(1)
  const area = await page.evaluate(() => document.documentElement.dataset.area)
  expect(area).toBeTruthy()
  const navy = await page.evaluate(() => {
    const bar = document.querySelector('.site-header')
    if (!bar) return ''
    return getComputedStyle(bar).getPropertyValue('--status-bar') || document.documentElement.style.getPropertyValue('--status-bar')
  })
  expect(navy.toLowerCase()).toContain('141f4d')
}

test('in-app paths open a city home with its hero and a navy header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/')
  await page.getByRole('button', { name: /Seattle/ }).click()
  await expectCityHome(page, 'Seattle')
  await expect(page.locator('html')).toHaveAttribute('data-area', 'seattle')
  await page.getByRole('button', { name: 'Eastside' }).click()
  await expectCityHome(page, 'Eastside')
  await expect(page.locator('html')).toHaveAttribute('data-area', 'eastside')
  await page.goto('/#/')
  await page.getByRole('button', { name: /Boston/ }).click()
  await expectCityHome(page, 'Boston')
  await expect(page.locator('html')).toHaveAttribute('data-area', 'boston')

  await page.goto('/#/seattle/guides')
  await page.locator('a.brand-link').click()
  await expectCityHome(page, 'Seattle')

  await page.goto('/#/seattle/guides')
  await page.goBack()
  await expectCityHome(page, 'Seattle')

  await page.goto('/#/boston')
  await page.goto('/#/boston/guides')
  await page.goBack()
  await expectCityHome(page, 'Boston')
})

test('a direct Seattle home still has one main and does not jump the hero', async ({ page }) => {
  await page.addInitScript(() => {
    const tops: number[] = []
    const start = performance.now()
    const tick = () => {
      const node = document.querySelector('h1.display')
      if (node) tops.push(Math.round(node.getBoundingClientRect().top))
      if (performance.now() - start < 1500) requestAnimationFrame(tick)
      else (window as unknown as { __heroTops?: number[] }).__heroTops = tops
    }
    requestAnimationFrame(tick)
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/seattle')
  await expectCityHome(page, 'Seattle')
  await page.waitForTimeout(400)
  const tops = await page.evaluate(() => (window as unknown as { __heroTops?: number[] }).__heroTops ?? [])
  const seen = tops.filter((value, index) => tops.indexOf(value) === index)
  const drift = seen.length ? Math.max(...seen) - Math.min(...seen) : 0
  expect(drift).toBeLessThanOrEqual(1)
})

test.describe('view transitions', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a guide card morphs into the guide', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'View Transitions run in Chromium')
    await page.addInitScript(() => {
      const mark = () => {
        const count = ((window as unknown as { __vt?: number }).__vt ?? 0) + 1
        ;(window as unknown as { __vt?: number }).__vt = count
      }
      const watch = () => {
        if (typeof document.startViewTransition !== 'function') return
        const original = document.startViewTransition.bind(document)
        document.startViewTransition = ((callback: Parameters<Document['startViewTransition']>[0]) => {
          mark()
          return original(callback)
        }) as Document['startViewTransition']
      }
      watch()
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/seattle')
    const card = page.getByRole('link', { name: /Pike Place Market Essentials/ })
    await expect(card).toBeVisible()
    await card.click()
    await expect(page).toHaveURL(/\/seattle\/guide\/pike-place/)
    await expect(page.getByRole('heading', { level: 1, name: 'Pike Place Market Essentials' })).toBeVisible()
    const started = await page.evaluate(() => (window as unknown as { __vt?: number }).__vt ?? 0)
    expect(started).toBeGreaterThan(0)
    const names = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')]
      return nodes.map((node) => node.style.viewTransitionName)
    })
    expect(names.some((name) => name.startsWith('guide-'))).toBe(true)
  })
})
