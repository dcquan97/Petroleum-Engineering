import { expect, test } from '@playwright/test'

const saved = {
  id: 51, kind: 'post', slug: 'saved-preview', title: 'Bản đã lưu', summary: 'Tóm tắt đã lưu',
  body: 'Nội dung đã lưu.', status: 'published', version: 3, updatedAt: '2025-12-03T09:00:00Z',
}
const session = {
  identity: { role: 'publisher', site: { slug: 'preview-fixture', name: 'Preview fixture' } }, csrfToken: 'a'.repeat(43),
}
const markup = '<img src="https://preview-image.invalid/x" onerror="window.previewExecuted=true">'

test('new and saved post previews use the form without reading or writing through the API', async ({ page }) => {
  const apiCalls: string[] = []
  const unexpectedRequests: string[] = []
  await page.route('https://preview-image.invalid/**', async (route) => {
    unexpectedRequests.push('external image')
    await route.abort()
  })
  await page.route('**/api/v1/**', async (route) => {
    const method = route.request().method()
    const path = new URL(route.request().url()).pathname
    apiCalls.push(`${method} ${path}`)
    const mockAdmin = (endpoint: string) => path === `/api/v1/admin/${endpoint}`
    if (mockAdmin('session') && (method === 'GET' || method === 'POST')) return route.fulfill({ json: session })
    if (mockAdmin('content') && method === 'GET') return route.fulfill({ json: { items: [saved], hasMore: false } })
    if (mockAdmin(`content/${saved.id}`) && method === 'GET') return route.fulfill({ json: { item: saved } })
    unexpectedRequests.push(`${method} ${path}`)
    return route.fulfill({ status: 404, json: { error: 'mock_route_missing' } })
  })

  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill('preview-fixture')
  await page.getByLabel('Email').fill('editor@example.test')
  await page.getByLabel('Mật khẩu').fill('fixture-only')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await page.getByRole('link', { name: 'Tạo bản nháp' }).click()

  const title = page.getByLabel('Tiêu đề', { exact: true })
  const summary = page.getByLabel('Tóm tắt', { exact: true })
  const body = page.getByRole('textbox', { name: 'Nội dung văn bản', exact: true })
  const trigger = page.getByRole('button', { name: 'Xem trước', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Xem trước bản nháp riêng tư' })
  const close = dialog.getByRole('button', { name: 'Đóng xem trước' })
  const article = dialog.getByRole('article')
  await title.fill('Bài mới chưa lưu')
  await summary.fill('Tóm tắt mới')
  const richBody = body.and(page.locator('.tiptap[contenteditable="true"]'))
  await richBody.fill('Đoạn đầu')
  await richBody.press('End')
  await richBody.press('Enter')
  await richBody.press('Enter')
  await page.keyboard.insertText(markup)
  await richBody.press('Enter')
  await page.keyboard.insertText('x'.repeat(3001))
  const callsBeforeNewPreview = apiCalls.length
  await trigger.click()
  await expect(close).toBeFocused()
  await expect(article.getByRole('heading', { name: 'Bài mới chưa lưu' })).toBeVisible()
  await expect(article.getByText('Tóm tắt mới', { exact: true })).toBeVisible()
  await expect(article.getByText(markup, { exact: true })).toBeVisible()
  await expect(article.locator('img, time, a')).toHaveCount(0)
  await expect(article.getByText('x'.repeat(3001), { exact: true })).toBeVisible()
  await expect(dialog.getByText(/Nội dung vượt giới hạn/)).toBeVisible()
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await expect.poll(() => dialog.evaluate(element => Math.max(
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
      element.scrollWidth - element.clientWidth,
      element.getBoundingClientRect().right - document.documentElement.clientWidth,
    ))).toBeLessThanOrEqual(1)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await expect(title).toHaveValue('Bài mới chưa lưu')
  expect(apiCalls).toHaveLength(callsBeforeNewPreview)

  const back = page.getByRole('link', { name: 'Quay lại nội dung' })
  page.once('dialog', dialog => dialog.dismiss())
  await back.click()
  await expect(title).toHaveValue('Bài mới chưa lưu')
  page.once('dialog', dialog => dialog.accept())
  await back.click()
  await page.getByRole('link', { name: `Sửa ${saved.title}` }).click()
  await expect(title).toHaveValue(saved.title)
  const callsBeforeSavedPreview = apiCalls.length
  await trigger.click()
  await expect(article.getByRole('heading', { name: saved.title })).toBeVisible()
  await expect(article.locator('time')).toHaveCount(0)
  await close.click()
  await expect(trigger).toBeFocused()

  await title.fill('Tiêu đề vừa sửa')
  await summary.fill('Tóm tắt vừa sửa')
  await body.and(page.locator('textarea')).fill('Nội dung vừa sửa.')
  const publish = page.getByRole('button', { name: 'Xuất bản lại' })
  await expect(publish).toBeDisabled()
  await trigger.click()
  await expect(article.getByRole('heading', { name: 'Tiêu đề vừa sửa' })).toBeVisible()
  await expect(article.getByText('Tóm tắt vừa sửa', { exact: true })).toBeVisible()
  await expect(article.getByText('Nội dung vừa sửa.', { exact: true })).toBeVisible()
  await expect(article.getByText(saved.body, { exact: true })).toHaveCount(0)
  await close.click()
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await expect(title).toHaveValue('Tiêu đề vừa sửa')
  await expect(publish).toBeDisabled()
  expect(apiCalls).toHaveLength(callsBeforeSavedPreview)
  expect(unexpectedRequests).toEqual([])
})
