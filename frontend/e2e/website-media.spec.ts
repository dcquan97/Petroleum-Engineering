import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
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
  try {
    await page.goto('/admin/login')
    await page.getByLabel('Mã site').fill(CMS_E2E_WEBSITE_SITE)
    await page.getByLabel('Email').fill(CMS_E2E_SITE_ADMIN_EMAIL)
    await page.getByLabel('Mật khẩu').fill(CMS_E2E_SITE_ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await page.getByRole('link', { name: 'Thư viện tệp', exact: true }).click()
    await page.getByLabel('Nhãn tệp').fill(label)
    await page.getByLabel('Chọn tệp PNG, JPEG, WebP hoặc PDF').setInputFiles({
      name: 'fixture.webp',
      mimeType: 'image/webp',
      buffer: Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAMAAgA0JaACdLoB+AADsAD+8MQL/yC5YXXI1/8gP+QH/ID/+PIAAAA=', 'base64'),
    })
    await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('Đã tải lên ở chế độ riêng tư.')
    const listing = await (await page.request.get('/api/v1/admin/media')).json()
    const asset = listing.assets.find((record: { label: string }) => record.label === label)
    expect(asset).toMatchObject({ mediaType: 'image/png', published: false })
    const assetPath = `/api/v1/public/media/${asset.key}`
    expect((await guest.request.get(assetPath)).status()).toBe(404)
    expect((await guest.request.get(`/api/v1/admin/media/${asset.id}/file`)).status()).toBe(401)
    await assertFits(page)

    const card = page.locator('li').filter({ has: page.getByRole('heading', { name: label, exact: true }) })
    page.once('dialog', dialog => dialog.accept())
    await card.getByRole('button', { name: 'Xuất bản ảnh', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('Đã xuất bản ảnh.')
    expect((await guest.request.get(assetPath)).status()).toBe(200)

    await page.getByRole('link', { name: 'Website và menu', exact: true }).click()
    await page.getByLabel('Tên website').fill(title)
    await page.getByLabel('Mô tả SEO trang chủ').fill(`Metadata ${unique}`)
    await page.getByLabel('Logo PNG').selectOption(asset.key)
    const reset = page.getByRole('button', { name: 'Dùng menu mặc định' })
    if (await reset.isVisible()) await reset.click()
    await page.getByRole('button', { name: 'Tạo menu riêng' }).click()
    await page.getByRole('button', { name: 'Thêm mục' }).click()
    await page.getByLabel('Nhãn mục 1').fill('Research test')
    await page.getByLabel('Đích mục 1').fill('/research')
    await page.getByRole('button', { name: 'Thêm mục' }).click()
    await page.getByLabel('Nhãn mục 2').fill('Programme test')
    await page.getByLabel('Đích mục 2').fill('/programme')
    await page.getByRole('button', { name: 'Đưa mục 2 lên' }).click()
    await page.getByLabel('Hiện mục 2').uncheck()
    await page.getByRole('button', { name: 'Lưu bản nháp cài đặt' }).click()
    await expect(page.getByRole('status')).toHaveText('Đã lưu bản nháp cài đặt.')
    await assertFits(page)

    const publicPage = await guest.newPage()
    await publicPage.goto('/')
    await expect(publicPage.getByRole('link', { name: title, exact: true })).toHaveCount(0)
    await confirmAction(page, 'Xuất bản cài đặt')
    await expect(page.getByRole('status')).toHaveText('Đã xuất bản cài đặt.')
    await publicPage.setViewportSize({ width: 390, height: 844 })
    await publicPage.reload()
    await expect(publicPage.locator('header img')).toHaveAttribute('src', assetPath)
    await expect(publicPage.locator('meta[name="description"]')).toHaveAttribute('content', `Metadata ${unique}`)
    await publicPage.getByText('Menu', { exact: true }).click()
    await expect(publicPage.getByRole('link', { name: 'Programme test', exact: true })).toBeVisible()
    await expect(publicPage.getByRole('link', { name: 'Research test', exact: true })).toHaveCount(0)
    await assertFits(publicPage)

    await page.getByRole('link', { name: 'Thư viện tệp', exact: true }).click()
    page.once('dialog', dialog => dialog.accept())
    await card.getByRole('button', { name: 'Gỡ ảnh công khai' }).click()
    await expect(page.getByRole('status')).toHaveText('Đã gỡ ảnh công khai.')
    expect((await guest.request.get(assetPath)).status()).toBe(404)
  } finally {
    await guest.close()
  }
})
