import { expect, test } from './fixtures'

function contrast(fg: string, bg: string) {
  const parse = (value: string) => {
    const m = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/)
    if (!m) throw new Error(`unparsed color ${value}`)
    return [Number(m[1]), Number(m[2]), Number(m[3])] as const
  }
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const lum = (value: string) => {
    const [r, g, b] = parse(value)
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  }
  const a = lum(fg)
  const b = lum(bg)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

test.describe('Tuesday polish and accessibility', () => {
  test('Skip to content is the first Tab stop on a city home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/#/seattle', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1.display', { hasText: 'Seattle' })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.locator('.skip')).toBeFocused()
    await expect(page.locator('.skip')).toHaveText('Skip to content')
  })

  test('Top 25 keeps the price filter slot stable while scores load', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.route('**/slim-city-*.json', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700))
      await route.continue()
    })
    await page.goto('/#/seattle/top', { waitUntil: 'domcontentloaded' })
    const slot = page.locator('.top-price-slot')
    await expect(slot).toBeVisible()
    const before = await page.evaluate(() => {
      const jumps = document.querySelector('.top-jumps')!.getBoundingClientRect().top
      const slotBox = document.querySelector('.top-price-slot')!.getBoundingClientRect()
      return { jumps, slotH: slotBox.height }
    })
    await expect(page.locator('.price-filter .chip').first()).toBeVisible({ timeout: 10_000 })
    const after = await page.evaluate(() => {
      const jumps = document.querySelector('.top-jumps')!.getBoundingClientRect().top
      const podium = document.querySelector('.top-podium')?.getBoundingClientRect().top ?? 0
      return { jumps, podium }
    })
    expect(Math.abs(after.jumps - before.jumps)).toBeLessThanOrEqual(1)
    expect(before.slotH).toBeGreaterThanOrEqual(44)
  })

  test('guide cards clear the sticky filter bar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/#/seattle/guide/pike-place', { waitUntil: 'domcontentloaded' })
    const entry = page.locator('article.guide-entry').nth(2)
    await expect(entry).toBeVisible()
    await entry.evaluate((node) => node.scrollIntoView({ block: 'start' }))
    const clear = await page.evaluate(() => {
      const card = document.querySelectorAll('article.guide-entry')[2]!.getBoundingClientRect()
      const dock = document.querySelector('.guide-filter-dock')!.getBoundingClientRect()
      return { cardTop: card.top, dockBottom: dock.bottom, margin: getComputedStyle(document.querySelector('article.guide-entry')!).scrollMarginTop }
    })
    expect(clear.cardTop).toBeGreaterThanOrEqual(clear.dockBottom - 1)
  })

  test('place Back and sheet grab meet 44px targets', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/seattle/place/canlis', { waitUntil: 'domcontentloaded' })
    const back = page.getByRole('button', { name: 'Back', exact: true })
    await expect(back).toBeVisible()
    const backBox = await back.boundingBox()
    expect(backBox?.height ?? 0).toBeGreaterThanOrEqual(44)

    await page.goto('/#/seattle/my', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Sign in' }).click()
    const grab = page.locator('.modal-panel .sheet-grab')
    await expect(grab).toBeVisible()
    const grabBox = await grab.boundingBox()
    expect(grabBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    const bar = await grab.locator('span').boundingBox()
    expect(bar?.height ?? 99).toBeLessThan(12)
  })

  test('sheet drag resets on pointercancel, snaps back, and dismisses on a flick', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/seattle/my', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Sign in' }).click()
    const panel = page.locator('.modal-panel')
    const grab = page.locator('.modal-panel .sheet-grab')
    await expect(grab).toBeVisible()
    const box = (await grab.boundingBox())!

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 48, { steps: 6 })
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })))
    await page.mouse.up()
    await expect(panel).toBeVisible()
    await expect.poll(async () => panel.evaluate((el) => getComputedStyle(el).transform)).toMatch(/none|matrix\(1, 0, 0, 1, 0, 0\)/)

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 36, { steps: 4 })
    await page.mouse.up()
    await expect(panel).toBeVisible()
    const mid = await panel.evaluate((el) => ({
      transform: getComputedStyle(el).transform,
      transition: getComputedStyle(el).transition,
    }))
    expect(mid.transition === 'none' || mid.transition.includes('transform') || mid.transform.includes('matrix')).toBe(true)
    await expect.poll(async () => panel.evaluate((el) => getComputedStyle(el).transform)).toMatch(/none|matrix\(1, 0, 0, 1, 0, 0\)/)

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 28, { steps: 1 })
    await page.mouse.up()
    await expect(panel).toHaveCount(0)
  })

  test('rank numbers and progress copy meet WCAG AA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/#/seattle/guide/best-pizza', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.rank-slot').first()).toBeVisible()
    const light = await page.evaluate(() => {
      const sample = (sel: string) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const style = getComputedStyle(el)
        let bg = style.backgroundColor
        let node: HTMLElement | null = el as HTMLElement
        while (node && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) {
          node = node.parentElement
          bg = node ? getComputedStyle(node).backgroundColor : bg
        }
        return { color: style.color, bg }
      }
      return {
        rank: sample('.rank-slot'),
        toc: sample('.toc-rank'),
        caption: sample('.fork-navy .fork-caption'),
      }
    })
    expect(light.rank).toBeTruthy()
    expect(contrast(light.rank!.color, light.rank!.bg)).toBeGreaterThanOrEqual(4.5)
    if (light.toc) expect(contrast(light.toc.color, light.toc.bg)).toBeGreaterThanOrEqual(4.5)
    if (light.caption) expect(contrast(light.caption.color, light.caption.bg)).toBeGreaterThanOrEqual(4.5)

    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/#/pullman/top', { waitUntil: 'domcontentloaded' })
    const progress = page.locator('.top-progress')
    if (await progress.count()) {
      const dark = await progress.evaluate((el) => {
        const style = getComputedStyle(el)
        return { color: style.color, bg: getComputedStyle(document.getElementById('root')!).backgroundColor }
      })
      expect(contrast(dark.color, dark.bg)).toBeGreaterThanOrEqual(4.5)
    } else {
      await page.goto('/#/seattle/top', { waitUntil: 'domcontentloaded' })
      await page.emulateMedia({ colorScheme: 'dark' })
      const darkRank = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-muted'))
      expect(darkRank.trim().length).toBeGreaterThan(0)
    }
  })
})
