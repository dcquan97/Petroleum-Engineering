import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openMore } from './admin-menu'
import type { Page } from '@playwright/test'
import { publicPages, publicPaths } from '../shared/site-routes'
import { homeCopy } from '../app/utils/public-copy'

async function loginPublisher(page: Page) {
  const site = process.env.CMS_E2E_SITE
  const email = process.env.CMS_E2E_EMAIL
  const password = process.env.CMS_E2E_PASSWORD
  if (!site || !email || !password) throw new Error('Disposable publisher fixture is required.')
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill(site)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/content$/)
}

async function confirmAction(page: Page, name: string) {
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name, exact: true }).click()
}

test('visual editor requires an authenticated session and never serves a draft to a public URL', async ({ page, request }) => {
  const endpoint = await request.get('/api/v1/admin/pages/home')
  expect(endpoint.status()).toBe(401)
  expect(endpoint.headers()['cache-control']).toMatch(/private.*no-store/)
  expect(endpoint.headers()['x-robots-tag']).toMatch(/noindex/)
  await page.goto('/admin/pages/home')
  await expect(page).toHaveURL(/\/admin\/login$/)
  const sitemap = await request.get('/sitemap.xml')
  expect(await sitemap.text()).not.toContain('/admin/pages')
})

test.describe('visual editing on the disposable site', () => {
  test.beforeEach(() => {
    test.skip(process.env.CMS_E2E_WRITE !== 'true' || process.env.CMS_E2E_VISUAL_PAGES !== 'true',
      'Use the approved disposable write profile and opt in to visual page fixtures.')
  })

  test('registry, live renderer, saved draft, publication and revision restore', async ({ page, browser, baseURL }) => {
    test.setTimeout(180_000)
    await loginPublisher(page)
    const guest = await browser.newContext({ baseURL })
    const publicPage = await guest.newPage()
    try {
      await page.goto('/admin/pages')
      await expect(page.locator('main li h2')).toHaveCount(11)
      for (const slug of publicPages) {
        await page.goto(`/admin/pages/${slug}`)
        await expect(page.getByRole('button', { name: 'Lưu bản nháp', exact: true })).toBeVisible()
        await expect(page.getByRole('region', { name: 'Khung xem trước' }).getByRole('heading', { level: 1 })).toBeVisible()
        expect(publicPaths[slug]).toBeTruthy()
      }
      const existing = await page.request.get('/api/v1/admin/pages/home')
      expect(existing.ok()).toBe(true)
      // Use a site without any homepage fixture before this test.
      expect((await existing.json()).item).toBeNull()
      await page.goto('/admin/pages/home')
      const frame = page.getByRole('region', { name: 'Khung xem trước' })
      const title = `Visual fixture ${randomUUID()}`
      await page.getByLabel('Tiêu đề hero').fill(title)
      await page.getByLabel('Mô tả', { exact: true }).fill('Illustrative homepage summary')
      await expect(frame.locator('.site-hero h1')).toHaveText(title)
      await expect(frame.locator('.site-hero .hero-grid')).toBeVisible()
      await expect(frame.locator('a[href]')).toHaveCount(0)
      await page.getByLabel('Kích thước').selectOption('desktop')
      await expect(frame.locator('.visual-preview-width')).toHaveCSS('width', '1200px')

      await page.getByText('Hero và nút hành động', { exact: true }).click()
      await page.getByLabel('Đích nút 1').fill('javascript:alert(1)')
      await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
      await expect(page.getByRole('alert')).toContainText('Kiểm tra')
      await page.getByLabel('Đích nút 1').fill('/study')
      await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
      await expect(page.getByText('Đã lưu bản nháp.', { exact: true })).toBeVisible()
      const beforePublish = await publicPage.goto('/')
      expect(await beforePublish!.text()).not.toContain(title)
      expect((await guest.request.get('/api/v1/public/pages/home')).status()).toBe(404)

      const adminDocument = await page.reload()
      expect(await adminDocument!.text()).not.toContain(title)
      await expect(frame.locator('.site-hero h1')).toHaveText(title)
      await page.getByLabel('Phiên bản xem trước').selectOption('published')
      await expect(frame.locator('.site-hero h1')).toHaveText(homeCopy.title)
      await page.getByLabel('Phiên bản xem trước').selectOption('draft')
      await confirmAction(page, 'Xuất bản')
      await expect(page.getByText('Đã xuất bản.', { exact: true })).toBeVisible()
      await publicPage.reload()
      await expect(publicPage.locator('.site-hero h1')).toHaveText(title)
      const publicHeading = await publicPage.locator('.site-hero h1').evaluate(el => el.outerHTML)
      expect(await frame.locator('.site-hero h1').evaluate(el => el.outerHTML)).toBe(publicHeading)

      await page.getByLabel('Tiêu đề hero').fill(`Private ${title}`)
      await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
      await expect(page.getByRole('status').filter({ hasText: /^Đã lưu bản nháp\.$/ })).toBeVisible()
      await expect(frame.locator('.site-hero h1')).toHaveText(`Private ${title}`)
      await publicPage.reload()
      await expect(publicPage.locator('.site-hero h1')).toHaveText(title)

      await page.getByRole('button', { name: 'Lịch sử phiên bản' }).click()
      const create = page.getByLabel('Phiên bản cần khôi phục').locator('option').filter({ hasText: /· create ·/ })
      await expect(create).toHaveCount(1)
      await page.getByLabel('Phiên bản cần khôi phục').selectOption({ label: (await create.textContent())! })
      await confirmAction(page, 'Khôi phục vào bản nháp')
      await expect(page.getByRole('status').filter({ hasText: /^Đã khôi phục vào bản nháp\.$/ })).toBeVisible()
      await expect(frame.locator('.site-hero h1')).toHaveText(title)
      await test.step('Unpublish homepage and verify the guest fallback', async () => {
        await confirmAction(page, 'Gỡ xuất bản')
        await expect(page.getByRole('status').filter({ hasText: /^Đã gỡ xuất bản\.$/ })).toBeVisible()
        expect((await guest.request.get('/api/v1/public/pages/home', { timeout: 10_000 })).status()).toBe(404)
        const publicFallback = await publicPage.reload({ waitUntil: 'domcontentloaded', timeout: 12_000 })
        expect(publicFallback?.status()).toBe(200)
        expect(await publicFallback!.text()).not.toContain(title)
        await expect(publicPage.locator('.site-hero h1')).toHaveText(homeCopy.title)
        await expect(publicPage.getByRole('heading', { name: `Private ${title}`, exact: true })).toHaveCount(0)
        await page.getByLabel('Phiên bản xem trước').selectOption('published')
        await expect(frame.locator('.site-hero h1')).toHaveText(homeCopy.title)
      }, { timeout: 30_000 })
      await openMore(page)
      await page.getByRole('button', { name: 'Đăng xuất' }).click()
      await expect(page).toHaveURL(/\/admin\/login$/)
      expect((await page.request.get('/api/v1/admin/pages/home')).status()).toBe(401)
    } finally {
      await guest.close()
    }
  })

  test('an in-flight page response after logout cannot place drafts in the next screen', async ({ page }) => {
    await loginPublisher(page)
    const held = Promise.withResolvers<undefined>()
    const entered = Promise.withResolvers<undefined>()
    await page.route('**/api/v1/admin/pages/about', async (route) => {
      entered.resolve(undefined)
      await held.promise
      await route.fulfill({ json: { item: { title: 'stale-private-title' } }, headers: { 'cache-control': 'private, no-store' } }).catch(() => {})
    })
    try {
      await page.goto('/admin/pages/about')
      await entered.promise
      await openMore(page)
      await page.getByRole('button', { name: 'Đăng xuất' }).click()
      await expect(page).toHaveURL(/\/admin\/login$/)
      held.resolve(undefined)
      await expect(page.getByText('stale-private-title')).toHaveCount(0)
      expect((await page.request.get('/api/v1/admin/pages/about')).status()).toBe(401)
    } finally {
      held.resolve(undefined)
    }
  })
})
