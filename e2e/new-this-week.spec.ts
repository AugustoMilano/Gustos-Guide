import { type Locator, type TestInfo } from '@playwright/test'
import { expect, test } from './fixtures'

// Headless WebKit never settles tap targets, so the other specs force the click there too.
const tap = (locator: Locator, info: TestInfo) =>
  info.project.name === 'webkit' ? locator.evaluate((node) => (node as HTMLElement).click()) : locator.click()

// Dec 15, 2026: Denver/Boulder and Chicago went on the guide Dec 14, so they are new. Seattle is not.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00-08:00'))
})

test('a city with places added this week shows New this week on home and at /new', async ({ page }, info) => {
  await page.goto('/#/denver')
  const section = page.locator('[data-new-section]')
  await expect(section.getByRole('heading', { name: 'New this week' })).toBeVisible()
  await expect(section.locator('[data-new-row]')).toHaveCount(4)
  await expect(section.getByText('Added yesterday').first()).toBeVisible()
  // Denver has no Gusto's Scores, so no badge shows.
  await expect(section.locator('.score-badge')).toHaveCount(0)
  await tap(section.getByRole('link', { name: /See all \d+/ }), info)
  await expect(page).toHaveURL(/\/denver\/new$/)
  await expect(page.getByRole('heading', { level: 1, name: 'New this week' })).toBeVisible()
  await expect(page.locator('[data-new-row]')).toHaveCount(20)
  await tap(page.getByRole('button', { name: /Show more/ }), info)
  await expect(page.locator('[data-new-row]')).toHaveCount(40)
  await expect(page.locator('.score-badge')).toHaveCount(0)
  await expect(page.getByText(/version/i)).toHaveCount(0)
})

test('a city with nothing new falls back to Recently added and is never empty', async ({ page }) => {
  await page.goto('/#/seattle/new')
  await expect(page.getByRole('heading', { level: 1, name: 'Recently added' })).toBeVisible()
  await expect(page.getByText('Nothing is new in the last 7 days')).toBeVisible()
  const rows = page.locator('[data-new-row]')
  await expect(rows.first()).toBeVisible()
  expect(await rows.count()).toBeGreaterThan(0)
  await expect(rows.first()).toContainText('Added Nov 14')
  await page.goto('/#/vancouver/new')
  await expect(page.getByRole('heading', { level: 1, name: 'Recently added' })).toBeVisible()
  await expect(page.locator('[data-new-row]')).toHaveCount(12)
  await page.goto('/#/seattle')
  await expect(page.locator('[data-new-section]').getByRole('heading', { name: 'Recently added' })).toBeVisible()
})

test('the footer links to the list for the open city', async ({ page }, info) => {
  await page.goto('/#/chicago')
  await tap(page.getByRole('contentinfo').getByRole('link', { name: 'New this week' }), info)
  await expect(page).toHaveURL(/\/chicago\/new$/)
  await expect(page.locator('[data-new-row]').first()).toBeVisible()
})
