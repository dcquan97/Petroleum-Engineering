import { expect, test } from '@playwright/test'
import { navigationLabels } from '../app/utils/parity-copy'
import { publicPages, publicPaths } from '../lib/site-routes'

const widths = [320, 390, 768, 1024, 1440]
const routes = ['/', '/about', '/programme', '/study', '/research', '/people', '/global', '/alumni', '/news', '/impact', '/contact']

test('homepage banner, competency cards and navigation adapt across public routes', async ({ page }) => {
  test.setTimeout(180_000)
  for (const width of widths) {
    await page.setViewportSize({ width, height: 920 })
    for (const path of routes) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
    }
    await page.goto('/')
    await expect(page.locator('.site-university')).toHaveText('The University of Danang – University of Science and Technology')
    const brand = page.locator('.site-brand')
    await expect(brand).toHaveAttribute('href', '/')
    await expect(brand).toHaveAccessibleDescription('Faculty of Chemical Engineering')
    await expect(brand.locator('.brand-programme')).toBeVisible()
    await expect(brand.locator('img')).toBeVisible()
    await expect.poll(() => brand.locator('img').evaluate(img => img instanceof HTMLImageElement ? img.naturalWidth : 0)).toBeGreaterThan(0)
    const hero = page.locator('.site-hero')
    const lab = hero.getByRole('img', { name: /pressure gauge/ })
    await expect(lab).toBeVisible()
    await expect.poll(() => lab.evaluate(img => img instanceof HTMLImageElement && img.naturalWidth > 0)).toBe(true)
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Petroleum Engineering')
    await expect(hero.getByRole('link', { name: 'View programme' })).toHaveAttribute('href', '/programme')
    await expect(hero.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact')
    const links = page.getByRole('navigation', { name: 'Explore petroleum engineering' }).getByRole('link')
    await expect(links).toHaveText(['Study & careers', 'Research', 'Industry partners'])
    expect(await links.evaluateAll(items => items.map(a => a.getAttribute('href')))).toEqual(['/study', '/research', '/global'])
    await expect(page.getByText('To be verified')).toHaveCount(0)
    const cards = page.locator('.competency-card')
    await expect(cards).toHaveCount(6)
    const rows = await cards.evaluateAll(items => new Set(items.map(el => Math.round(el.getBoundingClientRect().top))).size)
    expect(rows).toBe(width < 560 ? 6 : width < 900 ? 3 : 2)
    const toggle = page.getByRole('button', { name: 'Menu', exact: true })
    if (width < 980) {
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await toggle.click()
    }
    const primary = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(primary.getByRole('link')).toHaveCount(11)
    for (const key of publicPages) {
      const entry = primary.getByRole('link', { name: navigationLabels[key], exact: true })
      await expect(entry).toBeVisible()
      await expect(entry).toHaveAttribute('href', publicPaths[key])
    }
    if (width < 980) {
      const link = primary.getByRole('link').last()
      await expect(link).toBeVisible()
      await link.focus()
      await page.keyboard.press('Escape')
      await expect(toggle).toBeFocused()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await toggle.click()
      await expect(primary).toHaveJSProperty('scrollTop', 0)
      await expect(primary.getByRole('link').first()).toBeInViewport()
      await toggle.click()
      if (width <= 760) await expect(page.getByRole('navigation', { name: 'Contact and partnership' })).toBeVisible()
    }
  }

  await page.goto('/#/research')
  await expect(page).toHaveURL(/\/research$/)
  await expect(page.getByRole('heading', { name: 'Research & innovation' })).toBeVisible()
})

test('the homepage shows only the three newest public news links and omits an empty feed', async ({ page }) => {
  const records = [2, 4, 1, 3].map(day => ({
    slug: `post-${day}`, title: `Post ${day}`, summary: 'Summary', paragraphs: [], publishedAt: `2025-02-0${day}T01:00:00Z`,
  }))
  await page.route('**/api/v1/public/news', route => route.fulfill({ json: { state: 'ready', records } }))
  await page.goto('/')
  const news = page.locator('.home-news')
  await expect(news.locator('li a')).toHaveText(['Post 4', 'Post 3', 'Post 2'])
  await expect(news.locator('li a').first()).toHaveAttribute('href', '/news/post-4')
  await expect(news.locator('time').first()).toHaveAttribute('datetime', '2025-02-04T01:00:00Z')
  await page.route('**/api/v1/public/news', route => route.fulfill({ json: { state: 'empty', records: [] } }))
  await page.reload({ waitUntil: 'networkidle' })
  await expect(news).toHaveCount(0)
})

test('public palette follows OS and supports explicit light/dark across reloads', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  expect(await page.locator('html').evaluate(el => getComputedStyle(el).colorScheme)).toBe('dark')
  const theme = page.getByLabel('Colour theme')
  const title = page.locator('.home-section-competencies .competency-card h3').first()
  const shortcut = page.locator('.home-shortcuts a').first()
  await expect(title).toHaveCSS('color', 'rgb(230, 238, 244)')
  await theme.selectOption('light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(title).toHaveCSS('color', 'rgb(6, 25, 57)')
  await expect(shortcut).toHaveCSS('color', 'rgb(6, 25, 57)')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'light' })
  await theme.selectOption('dark')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(title).toHaveCSS('color', 'rgb(230, 238, 244)')
  await expect(shortcut).toHaveCSS('color', 'rgb(230, 238, 244)')
  const steps = page.locator('.home-section-pathways .career-steps span')
  await expect(steps).toHaveCount(4)
  expect(await steps.evaluateAll(items => new Set(items.map(el => getComputedStyle(el).backgroundColor)).size)).toBe(1)
})
