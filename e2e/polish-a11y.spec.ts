import { readFileSync } from 'node:fs'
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
    const cspErrors: string[] = []
    page.on('console', (msg) => {
      const text = msg.text()
      if (/content security policy|refused to execute inline script|unsafe-inline/i.test(text)) cspErrors.push(text)
    })
    page.on('pageerror', (error) => {
      if (/content security policy|inline script/i.test(error.message)) cspErrors.push(error.message)
    })
    const shipped = readFileSync('index.html', 'utf8')
    expect(shipped).not.toMatch(/<script(?![^>]*\bsrc=)/i)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/#/seattle', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1.display', { hasText: 'Seattle' })).toBeVisible()
    await expect(page.locator('main#main')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.locator('#skip-to-content')).toBeFocused()
    await expect(page.locator('#skip-to-content')).toHaveText('Skip to content')
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
    expect(cspErrors).toEqual([])
  })

  test('Skip to content works before the app bundle runs', async ({ page }) => {
    const cspErrors: string[] = []
    page.on('console', (msg) => {
      const text = msg.text()
      if (/content security policy|refused to execute inline script|unsafe-inline/i.test(text)) cspErrors.push(text)
    })
    page.on('pageerror', (error) => {
      if (/content security policy|inline script/i.test(error.message)) cspErrors.push(error.message)
    })
    await page.route((url) => {
      const path = url.pathname
      return path === '/src/main.tsx' || (path.startsWith('/assets/') && path.endsWith('.js'))
    }, (route) => route.abort())
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/#/seattle', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1.display', { hasText: 'Seattle' })).toBeVisible()
    await expect(page.locator('.pre-home')).toBeVisible()
    await expect(page.locator('main#main')).toBeHidden()
    await page.keyboard.press('Tab')
    await expect(page.locator('#skip-to-content')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.pre-home')).toBeFocused()
    expect(cspErrors).toEqual([])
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
    await page.waitForTimeout(400)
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
    await expect(page.getByRole('heading', { name: 'My guides' })).toBeVisible()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const grab = page.locator('.modal-panel .sheet-grab')
    await expect(grab).toBeVisible()
    const grabBox = await grab.boundingBox()
    expect(grabBox?.height ?? 0).toBeGreaterThanOrEqual(44)
    const bar = await grab.locator('span').boundingBox()
    expect(bar?.height ?? 99).toBeLessThan(12)
  })

  test('sheet drag resets on pointercancel, snaps back, and dismisses on a flick', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/seattle/my', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'My guides' })).toBeVisible()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    const panel = page.locator('.modal-panel')
    const grab = page.locator('.modal-panel .sheet-grab')
    await expect(grab).toBeVisible()

    const drag = async (dy: number, end: 'up' | 'cancel', slow: boolean) => {
      const start = await grab.evaluate((node) => {
        const rect = node.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1 }))
        return { x, y }
      })
      const steps = slow ? 6 : 1
      for (let step = 1; step <= steps; step += 1) {
        const y = start.y + (dy * step) / steps
        await page.evaluate(({ x, y }) => {
          window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1 }))
        }, { x: start.x, y })
        if (slow) await page.waitForTimeout(50)
      }
      if (end === 'cancel') {
        await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })))
      } else {
        await page.evaluate(({ x, y }) => {
          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1 }))
        }, { x: start.x, y: start.y + dy })
      }
    }

    await drag(48, 'cancel', false)
    await expect(panel).toBeVisible()
    await expect.poll(async () => panel.evaluate((el) => getComputedStyle(el).transform)).toMatch(/none|matrix\(1, 0, 0, 1, 0, 0\)/)

    await drag(36, 'up', true)
    await expect(panel).toBeVisible()
    const mid = await panel.evaluate((el) => ({
      transform: getComputedStyle(el).transform,
      transition: getComputedStyle(el).transition,
    }))
    expect(mid.transition === 'none' || mid.transition.includes('transform') || mid.transform.includes('matrix')).toBe(true)
    await expect.poll(async () => panel.evaluate((el) => getComputedStyle(el).transform)).toMatch(/none|matrix\(1, 0, 0, 1, 0, 0\)/)

    await drag(28, 'up', false)
    await expect(panel).toHaveCount(0)
  })

  test('rank numbers and progress copy meet WCAG AA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/#/seattle/guide/best-pizza', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Guide order' }).click()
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
    await page.goto('/#/seattle/top', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.top-row').first()).toBeVisible({ timeout: 10_000 })
    await page.locator('.top-row').first().click()
    await expect(page.locator('.fork-navy .fork-caption').first()).toBeVisible({ timeout: 10_000 })
    const lightCaption = await page.locator('.fork-navy .fork-caption').first().evaluate((el) => {
      const style = getComputedStyle(el)
      let bg = style.backgroundColor
      let node: HTMLElement | null = el
      while (node && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) {
        node = node.parentElement
        bg = node ? getComputedStyle(node).backgroundColor : bg
      }
      return { color: style.color, bg }
    })
    expect(contrast(lightCaption.color, lightCaption.bg)).toBeGreaterThanOrEqual(4.5)

    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/#/seattle/top', { waitUntil: 'domcontentloaded' })
    const progress = page.locator('.top-progress')
    await expect(progress).toBeVisible({ timeout: 10_000 })
    const dark = await progress.evaluate((el) => {
      const style = getComputedStyle(el)
      return { color: style.color, bg: getComputedStyle(document.getElementById('root')!).backgroundColor }
    })
    expect(contrast(dark.color, dark.bg)).toBeGreaterThanOrEqual(4.5)
  })

  test('phone city home still tabs to Skip first, in dark mode', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/#/seattle', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1.display', { hasText: 'Seattle' })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.locator('.skip')).toBeFocused()
  })
})
