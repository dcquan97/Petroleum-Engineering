import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openMore } from './admin-menu'
import type { Page } from '@playwright/test'

async function assertFits(page: Page) {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  }
}

async function confirmAction(page: Page, name: string) {
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name, exact: true }).click()
}

test('site admin can publish approved branding and navigation while media remains site-controlled', async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000)
  const { CMS_E2E_WRITE, CMS_E2E_WEBSITE_SITE, CMS_E2E_SITE_ADMIN_EMAIL, CMS_E2E_SITE_ADMIN_PASSWORD } = process.env
  test.skip(CMS_E2E_WRITE !== 'true' || !CMS_E2E_WEBSITE_SITE, 'Use a disposable approved website test site.')
  if (!CMS_E2E_WEBSITE_SITE || !CMS_E2E_SITE_ADMIN_EMAIL || !CMS_E2E_SITE_ADMIN_PASSWORD) throw new Error('Missing isolated website test configuration.')

  const unique = randomUUID().slice(0, 8)
  const title = `Website test ${unique}`
  const label = `WebP test ${unique}`
  const guest = await browser.newContext({ baseURL })
  page.setDefaultTimeout(8_000)
  page.setDefaultNavigationTimeout(12_000)
  guest.setDefaultTimeout(8_000)
  guest.setDefaultNavigationTimeout(12_000)
  const apiTimeout = { timeout: 10_000 }
  const adminNav = page.getByRole('navigation', { name: 'Quản trị', exact: true })
  const mediaLink = adminNav.getByRole('link', { name: 'Thư viện tệp', exact: true })
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: label, exact: true }) })
  const status = (message: string) => expect(page.getByRole('status').and(page.getByText(message, { exact: true }))).toBeVisible({ timeout: 12_000 })
  const closeGuest = () => test.step('Close the guest browser context', () => guest.close(), { timeout: 5_000 })
  try {
    await test.step('Sign in as site admin and open the media library', async () => {
      await page.goto('/admin/login', { waitUntil: 'domcontentloaded' })
      await page.getByLabel('Mã site').fill(CMS_E2E_WEBSITE_SITE)
      await page.getByLabel('Email').fill(CMS_E2E_SITE_ADMIN_EMAIL)
      await page.getByLabel('Mật khẩu').fill(CMS_E2E_SITE_ADMIN_PASSWORD)
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
      await expect(page).toHaveURL(/\/admin\/content$/)
      await mediaLink.click()
      await expect(page).toHaveURL(/\/admin\/media$/)
    }, { timeout: 25_000 })

    const asset = await test.step('Upload WebP and verify the PNG is private', async () => {
      await page.getByLabel('Nhãn tệp', { exact: true }).fill(label)
      await page.getByLabel('Chọn tệp PNG, JPEG, WebP hoặc PDF', { exact: true }).setInputFiles({
        name: 'fixture.webp',
        mimeType: 'image/webp',
        buffer: Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAMAAgA0JaACdLoB+AADsAD+8MQL/yC5YXXI1/8gP+QH/ID/+PIAAAA=', 'base64'),
      })
      await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
      await status('Đã tải lên ở chế độ riêng tư.')
      await expect(card).toBeVisible()
      const response = await page.request.get('/api/v1/admin/media', apiTimeout)
      expect(response.status()).toBe(200)
      const listing = await response.json()
      const uploaded = listing.assets.find((record: { label: string }) => record.label === label)
      expect(uploaded).toMatchObject({ mediaType: 'image/png', published: false })
      expect((await guest.request.get(`/api/v1/public/media/${uploaded.key}`, apiTimeout)).status()).toBe(404)
      expect((await guest.request.get(`/api/v1/admin/media/${uploaded.id}/file`, apiTimeout)).status()).toBe(401)
      await assertFits(page)
      return uploaded
    }, { timeout: 25_000 })
    const assetPath = `/api/v1/public/media/${asset.key}`

    await test.step('Publish the uploaded PNG', async () => {
      page.once('dialog', dialog => dialog.accept())
      await card.getByRole('button', { name: 'Xuất bản ảnh', exact: true }).click()
      await status('Đã xuất bản ảnh.')
      expect((await guest.request.get(assetPath, apiTimeout)).status()).toBe(200)
    }, { timeout: 18_000 })

    await test.step('Save draft branding and configure a hidden menu entry', async () => {
      await openMore(page)
      await adminNav.getByRole('link', { name: 'Website và menu', exact: true }).click()
      await expect(page).toHaveURL(/\/admin\/website$/)
      await page.getByLabel('Tên website', { exact: true }).fill(title)
      await page.getByLabel('Mô tả SEO trang chủ', { exact: true }).fill(`Metadata ${unique}`)
      await page.getByRole('combobox', { name: /^Logo PNG(?:\s|$)/ }).selectOption(asset.key)
      const reset = page.getByRole('button', { name: 'Dùng menu mặc định', exact: true })
      if (await reset.isVisible()) await reset.click()
      await page.getByRole('button', { name: 'Tạo menu riêng', exact: true }).click()
      const addMenuItem = page.getByRole('button', { name: 'Thêm mục', exact: true })
      await addMenuItem.click()
      await page.getByLabel('Nhãn mục 1', { exact: true }).fill('Research test')
      await page.getByLabel('Đích mục 1', { exact: true }).fill('/research')
      await addMenuItem.click()
      await page.getByLabel('Nhãn mục 2', { exact: true }).fill('Programme test')
      await page.getByLabel('Đích mục 2', { exact: true }).fill('/programme')
      await page.getByRole('button', { name: 'Đưa mục 2 lên', exact: true }).click()
      await expect(page.getByLabel('Nhãn mục 1', { exact: true })).toHaveValue('Programme test')
      await expect(page.getByLabel('Nhãn mục 2', { exact: true })).toHaveValue('Research test')
      await page.getByLabel('Hiện mục 2', { exact: true }).uncheck()
      await page.getByRole('button', { name: 'Lưu bản nháp cài đặt', exact: true }).click()
      await status('Đã lưu bản nháp cài đặt.')
      await assertFits(page)
    }, { timeout: 30_000 })

    const publicPage = await guest.newPage()
    await test.step('Publish settings and verify branding and mobile navigation as a guest', async () => {
      await publicPage.setViewportSize({ width: 390, height: 844 })
      await publicPage.goto('/', { waitUntil: 'domcontentloaded' })
      const brand = publicPage.getByRole('banner').getByRole('link', { name: title, exact: true })
      await expect(brand).toHaveCount(0)
      await confirmAction(page, 'Xuất bản cài đặt')
      await status('Đã xuất bản cài đặt.')
      await publicPage.reload({ waitUntil: 'domcontentloaded' })
      await expect(brand).toBeVisible()
      await expect(brand.locator('img')).toHaveAttribute('src', assetPath)
      await expect(publicPage.locator('meta[name="description"]')).toHaveAttribute('content', `Metadata ${unique}`)
      const menu = publicPage.getByRole('button', { name: 'Menu', exact: true })
      await menu.click()
      await expect(menu).toHaveAttribute('aria-expanded', 'true')
      const navigation = publicPage.getByRole('navigation', { name: 'Main navigation', exact: true })
      const programme = navigation.getByRole('link', { name: 'Programme test', exact: true })
      await expect(programme).toBeVisible()
      await expect(programme).toHaveAttribute('href', '/programme')
      await expect(navigation.getByRole('link', { name: 'Research test', exact: true })).toHaveCount(0)
      await assertFits(publicPage)
    }, { timeout: 30_000 })

    await test.step('Revoke the referenced logo and verify the public fallback', async () => {
      await mediaLink.click()
      await expect(page).toHaveURL(/\/admin\/media$/)
      page.once('dialog', dialog => dialog.accept())
      await card.getByRole('button', { name: 'Gỡ ảnh công khai', exact: true }).click()
      await status('Đã gỡ ảnh công khai.')
      expect((await guest.request.get(assetPath, apiTimeout)).status()).toBe(404)
      await publicPage.reload({ waitUntil: 'domcontentloaded' })
      const brand = publicPage.getByRole('banner').getByRole('link', { name: title, exact: true })
      await expect(brand).toBeVisible()
      await expect(brand.locator('img')).toHaveAttribute('src', '/brand/dut.webp')
      await expect(brand.locator('img')).toHaveJSProperty('naturalWidth', 160)
    }, { timeout: 22_000 })
  } catch (error) {
    await closeGuest().catch(() => {})
    throw error
  }
  await closeGuest()
})
