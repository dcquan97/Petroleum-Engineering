import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openMore } from './admin-menu'
import type { Page } from '@playwright/test'

const publicRoutes = ['/', '/about', '/programme', '/study', '/research', '/people', '/global', '/alumni', '/news', '/impact', '/contact', '/status', '/news/non-existent-test-article']
const widths = [320, 390, 768, 1024, 1440]

async function fitsViewport(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
}

test('public screens and the login form fit phone, tablet and desktop widths', async ({ page }) => {
  test.setTimeout(180_000)
  for (const width of widths) {
    await page.setViewportSize({ width, height: 920 })
    for (const path of [...publicRoutes, '/admin/login']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await fitsViewport(page)
    }
  }
})

test('anonymous browser cannot reach content, editor, guide or admin API', async ({ page, request }) => {
  for (const path of ['/admin', '/admin/content', '/admin/content/new', '/admin/content/1', '/admin/guide', '/admin/guide/website']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/admin\/login$/)
    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  }
  expect((await request.get('/api/v1/admin/content')).status()).toBe(401)
})

test('publisher can draft, preview, publish, edit, unpublish and log out', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000)
  page.setDefaultTimeout(10_000)
  page.setDefaultNavigationTimeout(15_000)
  const { CMS_E2E_WRITE, CMS_E2E_SITE, CMS_E2E_EMAIL, CMS_E2E_PASSWORD } = process.env
  test.skip(CMS_E2E_WRITE !== 'true', 'Use an approved writable isolated test site.')
  if (!CMS_E2E_SITE || !CMS_E2E_EMAIL || !CMS_E2E_PASSWORD) throw new Error('Missing isolated test credentials.')

  const slug = `workflow-${randomUUID()}`
  const guest = await browser.newContext({ baseURL })
  guest.setDefaultNavigationTimeout(15_000)
  const adminNav = page.getByRole('navigation', { name: 'Quản trị', exact: true })
  try {
    await page.goto('/admin/login')
    await page.getByLabel('Mã site').fill(CMS_E2E_SITE)
    await page.getByLabel('Email').fill(CMS_E2E_EMAIL)
    await page.getByLabel('Mật khẩu').fill(CMS_E2E_PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(page).toHaveURL(/\/admin\/content$/)
    const session = (await page.context().cookies()).find(cookie => cookie.name === '__Host-cms-session')
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/' })

    // Reopening the login bookmark must reuse the session without another sign-in.
    await page.goto('/admin/login')
    await expect(page).toHaveURL(/\/admin\/content$/)
    await expect(adminNav).toBeVisible()
    await expect(page.getByLabel('Mật khẩu')).toHaveCount(0)

    await adminNav.getByRole('link', { name: 'Tổng quan', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible()
    await expect(page.getByText('Tổng bài viết', { exact: true })).toBeVisible()
    for (const width of widths) {
      await page.setViewportSize({ width, height: 920 })
      await fitsViewport(page)
      await openMore(page)
      await expect(adminNav.getByRole('link', { name: 'Hướng dẫn sử dụng', exact: true })).toBeVisible()
    }
    await adminNav.getByRole('link', { name: 'Hướng dẫn sử dụng', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Hướng dẫn sử dụng' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Đăng tin tiếng Anh đầu tiên' })).toBeVisible()
    for (const width of widths) {
      await page.setViewportSize({ width, height: 920 })
      await fitsViewport(page)
    }

    await adminNav.getByRole('link', { name: 'Nội dung', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/content$/)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 920 })
      await fitsViewport(page)
    }
    await page.getByRole('link', { name: 'Tạo bản nháp' }).click()
    await page.getByLabel('Slug bài viết').fill(slug)
    await page.getByLabel('Tiêu đề', { exact: true }).fill('Bài kiểm thử')
    await page.getByLabel('Tóm tắt').fill('Tóm tắt kiểm thử')
    await page.getByRole('textbox', { name: 'Nội dung văn bản', exact: true }).and(page.locator('.tiptap[contenteditable="true"]')).fill('Đoạn văn bản kiểm thử.')
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
    await expect(page.getByRole('heading', { name: 'Sửa nội dung' })).toBeVisible()
    const editorUrl = page.url()
    expect((await guest.request.get(`/api/v1/public/news/${slug}`, { timeout: 10_000 })).status()).toBe(404)
    await page.getByRole('button', { name: 'Xem trước' }).click()
    const preview = page.getByRole('dialog', { name: 'Xem trước bản nháp riêng tư' })
    await expect(preview.getByRole('heading', { name: 'Bài kiểm thử' })).toBeVisible()
    await preview.getByRole('button', { name: 'Đóng xem trước' }).click()
    await page.getByRole('button', { name: 'Lịch sử phiên bản' }).click()
    await expect(page.getByRole('heading', { name: 'Lịch sử phiên bản' })).toBeVisible()
    for (const width of widths) {
      await page.setViewportSize({ width, height: 920 })
      await fitsViewport(page)
    }

    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Xuất bản', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('Đã xuất bản')
    const publicPage = await guest.newPage()
    await publicPage.goto(`/news/${slug}`)
    await expect(publicPage.getByRole('heading', { name: 'Bài kiểm thử' })).toBeVisible()
    await expect(publicPage.getByRole('article').getByText('Đoạn văn bản kiểm thử.')).toBeVisible()
    await expect(publicPage.getByRole('article').locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/)

    await page.getByLabel('Tiêu đề', { exact: true }).fill('Thay đổi trong bản nháp')
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
    await expect(page.getByRole('status')).toContainText('Đã lưu bản nháp')
    await publicPage.reload()
    await expect(publicPage.getByRole('heading', { name: 'Bài kiểm thử' })).toBeVisible()
    await expect(publicPage.getByRole('heading', { name: 'Thay đổi trong bản nháp' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Lịch sử phiên bản' }).click()
    const original = page.getByRole('listitem').filter({ has: page.locator('summary').filter({ hasText: /^Bài kiểm thử · create · #\d+$/ }) })
    await original.locator('summary').click()
    page.once('dialog', dialog => dialog.accept())
    await original.getByRole('button', { name: 'Khôi phục vào bản nháp', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('Đã khôi phục vào bản nháp')
    await expect(page.getByLabel('Tiêu đề', { exact: true })).toHaveValue('Bài kiểm thử')

    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Gỡ xuất bản' }).click()
    await expect(page.getByRole('status')).toContainText('Đã gỡ xuất bản')
    expect((await guest.request.get(`/api/v1/public/news/${slug}`, { timeout: 10_000 })).status()).toBe(404)
    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Xóa bản nháp' }).click()
    await expect(page).toHaveURL(/\/admin\/content$/)
    await openMore(page)
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/admin\/login$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
    await page.goto(editorUrl)
    await expect(page).toHaveURL(/\/admin\/login$/)
  } finally {
    await guest.close()
  }
})
