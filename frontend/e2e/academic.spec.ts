import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openMore } from './admin-menu'
import type { Page } from '@playwright/test'

async function login(page: Page, site: string, email: string, password: string) {
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill(site)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(/\/admin\/content$/)
}

async function confirmAction(page: Page, name: string) {
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name, exact: true }).click()
}

async function fitsAtAllWidths(page: Page) {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  }
}

test('academic editor submits private evidence and publisher reviews before publication', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const {
    CMS_E2E_WRITE, CMS_E2E_SITE, CMS_E2E_EDITOR_EMAIL, CMS_E2E_EDITOR_PASSWORD,
    CMS_E2E_EMAIL, CMS_E2E_PASSWORD,
  } = process.env
  test.skip(CMS_E2E_WRITE !== 'true', 'Use an approved writable isolated test site.')
  if (!CMS_E2E_SITE || !CMS_E2E_EDITOR_EMAIL || !CMS_E2E_EDITOR_PASSWORD || !CMS_E2E_EMAIL || !CMS_E2E_PASSWORD) {
    throw new Error('Missing isolated editor or publisher test configuration.')
  }

  const slug = `m4-check-${randomUUID()}`
  const title = `Kiểm thử chủ đề ${slug}`
  const publisher = await browser.newContext({ baseURL })
  const guest = await browser.newContext({ baseURL })
  try {
    await login(page, CMS_E2E_SITE, CMS_E2E_EDITOR_EMAIL, CMS_E2E_EDITOR_PASSWORD)
    await openMore(page)
    await page.getByRole('link', { name: 'Học thuật', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Học thuật', exact: true })).toBeVisible()
    await fitsAtAllWidths(page)
    await page.getByRole('link', { name: 'Tạo bản nháp' }).click()
    await page.getByLabel('Loại nội dung').selectOption('research_theme')
    await page.getByLabel('Slug hồ sơ học thuật').fill(slug)
    await page.getByLabel('Tiêu đề').fill(title)
    await page.getByLabel('Tóm tắt').fill('Mô tả cho phép thử cô lập.')
    await page.getByLabel('Nội dung văn bản').fill('Nội dung kiểm thử.')
    await page.getByLabel('Tên nguồn minh chứng').fill('Nguồn kiểm thử')
    await page.getByLabel('URL minh chứng (HTTPS)').fill('https://source.example.test/evidence')
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
    await expect(page.getByRole('heading', { name: 'Sửa nội dung' })).toBeVisible()
    const editorUrl = page.url()
    await confirmAction(page, 'Gửi duyệt')
    await expect(page.getByRole('status')).toHaveText('Đã gửi duyệt minh chứng.')
    await expect(page.getByRole('button', { name: 'Duyệt minh chứng' })).toHaveCount(0)
    await fitsAtAllWidths(page)

    const publicPage = await guest.newPage()
    await publicPage.goto('/research')
    const evidenceRow = publicPage.getByRole('region', { name: 'Published research evidence' })
      .getByRole('row').filter({ has: publicPage.getByRole('rowheader').filter({ hasText: title }) })
    await expect(evidenceRow).toHaveCount(0)

    const reviewPage = await publisher.newPage()
    await login(reviewPage, CMS_E2E_SITE, CMS_E2E_EMAIL, CMS_E2E_PASSWORD)
    await reviewPage.goto(editorUrl)
    await confirmAction(reviewPage, 'Duyệt minh chứng')
    await expect(reviewPage.getByRole('status')).toHaveText('Đã duyệt minh chứng.')
    await publicPage.reload()
    await expect(evidenceRow).toHaveCount(0)

    await confirmAction(reviewPage, 'Xuất bản')
    await expect(reviewPage.getByRole('status')).toHaveText('Đã xuất bản.')
    await publicPage.reload()
    const source = evidenceRow.getByRole('link', { name: 'Nguồn kiểm thử', exact: true })
    await expect(source).toBeVisible()
    await expect(source).toHaveAttribute('href', 'https://source.example.test/evidence')
    await fitsAtAllWidths(publicPage)

    await confirmAction(reviewPage, 'Gỡ xuất bản')
    await expect(reviewPage.getByRole('status')).toHaveText('Đã gỡ xuất bản.')
    await publicPage.reload()
    await expect(evidenceRow).toHaveCount(0)
    await confirmAction(reviewPage, 'Xóa bản nháp')
    await expect(reviewPage).toHaveURL(/\/admin\/content\?scope=academic$/)
  } finally {
    await publisher.close()
    await guest.close()
  }
})
