import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { openMore } from './admin-menu'

const session = {
  identity: { role: 'publisher', site: { slug: 'article-fixture', name: 'Article fixture' } },
  csrfToken: 'a'.repeat(43),
}

test('mobile toolbar and unsaved preview keep plain paste and safe links', async ({ page }) => {
  const apiCalls: string[] = []
  let remoteImages = 0
  await page.route('https://tracker.example.test/**', async (route) => {
    remoteImages++
    await route.abort()
  })
  await page.route('**/api/v1/admin/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()
    apiCalls.push(`${method} ${path}`)
    if (path.endsWith('/session')) return route.fulfill({ json: session })
    if (path.endsWith('/content') && method === 'GET') return route.fulfill({ json: { items: [], hasMore: false } })
    return route.fulfill({ status: 404, json: { error: 'test_route_missing' } })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill('article-fixture')
  await page.getByLabel('Email').fill('editor@example.test')
  await page.getByLabel('Mật khẩu').fill('fixture-only')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await page.getByRole('link', { name: 'Tạo bản nháp' }).click()
  const title = page.getByLabel('Tiêu đề', { exact: true })
  const slug = page.getByLabel('Slug bài viết')
  await title.fill('Địa chất dầu khí')
  await expect(slug).toHaveValue('dia-chat-dau-khi')
  await slug.fill('slug-rieng')
  await title.fill('Địa chất dầu khí 2026')
  await expect(slug).toHaveValue('slug-rieng')
  await page.getByRole('button', { name: 'Dùng slug từ tiêu đề' }).click()
  await expect(slug).toHaveValue('dia-chat-dau-khi-2026')
  await page.getByLabel('Tóm tắt', { exact: true }).fill('Tóm tắt chưa lưu')

  const editor = page.getByRole('textbox', { name: 'Nội dung văn bản', exact: true }).and(page.locator('.tiptap[contenteditable="true"]'))
  await editor.fill('Nguồn thử nghiệm')
  await page.getByRole('button', { name: 'Tiêu đề cấp 3' }).click()
  await editor.selectText({ timeout: 2000 })
  await expect.poll(() => editor.evaluate((element) => {
    const selection = element.ownerDocument.getSelection()
    const text = element.textContent
    if (element.ownerDocument.activeElement !== element || !text || !selection || selection.isCollapsed ||
        !element.contains(selection.anchorNode) || !element.contains(selection.focusNode) ||
        selection.toString() !== text) return false

    const state = (element as HTMLElement & { editor?: import('@tiptap/core').Editor }).editor?.state
    if (!state) return true
    let first = Infinity
    let last = -1
    state.doc.descendants((node, pos) => {
      if (node.isText) {
        first = Math.min(first, pos)
        last = Math.max(last, pos + node.nodeSize)
      }
    })
    const { from, to } = state.selection
    return last > first && from < to && from <= first && to >= last
  }, undefined, { timeout: 500 }), {
    timeout: 2000,
    message: 'Full editor selection before formatting',
  }).toBe(true)
  await page.getByRole('button', { name: 'In đậm' }).click()
  await page.getByRole('button', { name: 'Gạch chân' }).click()
  await page.getByRole('button', { name: 'Liên kết', exact: true }).click()
  await page.getByLabel('URL liên kết (HTTPS)').fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByRole('alert')).toContainText('URL HTTPS hợp lệ')
  await page.getByLabel('URL liên kết (HTTPS)').fill('https://source.example.test/a')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(editor.locator('h3 strong u')).toHaveText('Nguồn thử nghiệm')
  await expect(editor.locator('a')).toHaveAttribute('href', 'https://source.example.test/a')

  const pasted = '<img src="https://tracker.example.test/pixel">'
  await editor.press('End')
  await editor.press('Enter')
  await editor.evaluate((element, plainText) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', plainText)
    clipboardData.setData('text/html', plainText)
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  }, pasted)
  await expect(editor).toContainText(pasted)
  await page.getByRole('button', { name: 'Danh sách đánh số' }).click()
  await expect(editor.locator('ol li')).toContainText(pasted)
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(editor.locator('ol')).toHaveCount(0)
  await page.getByRole('button', { name: 'Làm lại' }).click()
  await expect(editor.locator('ol li')).toContainText(pasted)
  const callsBeforePreview = apiCalls.length
  const trigger = page.getByRole('button', { name: 'Xem trước', exact: true })
  await trigger.click()
  const preview = page.getByRole('dialog', { name: 'Xem trước bản nháp riêng tư' })
  await expect(preview.getByRole('heading', { name: 'Nguồn thử nghiệm', level: 3 })).toBeVisible()
  await expect(preview.getByText(pasted, { exact: true })).toBeVisible()
  await expect(preview.locator('a, img')).toHaveCount(0)
  await expect.poll(() => preview.evaluate(element => Math.max(
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
    element.scrollWidth - element.clientWidth,
  ))).toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  expect(apiCalls).toHaveLength(callsBeforePreview)
  expect(remoteImages).toBe(0)
})

test('rich media and SEO snapshots survive a private edit and are visible in a second browser', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const { CMS_E2E_WRITE, CMS_E2E_SITE, CMS_E2E_EMAIL, CMS_E2E_PASSWORD } = process.env
  test.skip(CMS_E2E_WRITE !== 'true', 'Use an isolated writable test site.')
  if (!CMS_E2E_SITE || !CMS_E2E_EMAIL || !CMS_E2E_PASSWORD) throw new Error('Missing isolated test fixture.')
  const slug = `article-editor-${randomUUID()}`
  const guest = await browser.newContext({ baseURL })
  const assetLabel = `Article PNG ${slug}`
  const mediaLibrary = page.getByRole('navigation', { name: 'Quản trị' }).getByRole('link', { name: 'Thư viện tệp' })
  const mediaCard = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: assetLabel, exact: true }) })
  const status = (message: string) => expect(page.getByRole('status').and(page.getByText(message, { exact: true }))).toBeVisible()
  const confirm = async (name: string) => {
    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name, exact: true }).click()
  }
  try {
    await page.goto('/admin/login')
    await page.getByLabel('Mã site').fill(CMS_E2E_SITE)
    await page.getByLabel('Email').fill(CMS_E2E_EMAIL)
    await page.getByLabel('Mật khẩu').fill(CMS_E2E_PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await mediaLibrary.click()
    await page.getByLabel('Nhãn tệp', { exact: true }).fill(assetLabel)
    await page.getByLabel('Chọn tệp PNG, JPEG, WebP hoặc PDF', { exact: true }).setInputFiles({
      name: 'fixture.webp', mimeType: 'image/webp',
      buffer: Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAMAAgA0JaACdLoB+AADsAD+8MQL/yC5YXXI1/8gP+QH/ID/+PIAAAA=', 'base64'),
    })
    await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
    await status('Đã tải lên ở chế độ riêng tư.')
    await expect(mediaCard).toBeVisible()
    const library = await (await page.request.get('/api/v1/admin/media')).json()
    const asset = library.assets.find((entry: { label: string }) => entry.label === assetLabel)
    expect(asset).toMatchObject({ published: false, mediaType: 'image/png' })
    const publicMedia = `/api/v1/public/media/${asset.key}`
    expect((await guest.request.get(publicMedia)).status()).toBe(404)
    expect((await guest.request.get(`/api/v1/admin/media/${asset.id}/file`)).status()).toBe(401)

    await page.getByRole('navigation', { name: 'Quản trị' }).getByRole('link', { name: 'Nội dung', exact: true }).click()
    await page.getByRole('link', { name: 'Tạo bản nháp' }).click()
    await page.getByLabel('Tiêu đề', { exact: true }).fill('Kiểm thử bài viết')
    await page.getByLabel('Slug bài viết').fill(slug)
    await page.getByLabel('Tóm tắt', { exact: true }).fill('Tóm tắt kiểm thử')
    const editor = page.getByRole('textbox', { name: 'Nội dung văn bản', exact: true }).and(page.locator('.tiptap[contenteditable="true"]'))
    await editor.fill('Phần đã công khai')
    await page.getByRole('button', { name: 'Tiêu đề cấp 2' }).click()
    const chooseImage = async (trigger: string, apply: string, alt: string) => {
      await page.getByRole('button', { name: trigger, exact: true }).click()
      const picker = page.getByRole('group', { name: 'Thư viện ảnh' })
      await picker.getByRole('combobox', { name: 'Ảnh PNG' }).selectOption(asset.key)
      await picker.getByLabel('Văn bản thay thế').fill(alt)
      await picker.getByLabel('Chú thích ảnh').fill(`Chú thích ${alt}`)
      await picker.getByRole('button', { name: apply, exact: true }).click()
    }
    await chooseImage('Ảnh nội dung', 'Áp dụng ảnh nội dung', 'Ảnh trong bài')
    await chooseImage('Chọn ảnh bìa', 'Áp dụng ảnh bìa', 'Ảnh bìa bài')
    await page.getByLabel('Tiêu đề SEO', { exact: true }).fill('Tiêu đề cho tìm kiếm')
    await page.getByLabel('Mô tả SEO', { exact: true }).fill('Mô tả cho tìm kiếm')
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click()
    const preview = page.getByRole('dialog', { name: 'Xem trước bản nháp riêng tư' })
    for (const alt of ['Ảnh trong bài', 'Ảnh bìa bài']) {
      const image = preview.getByRole('img', { name: alt, exact: true })
      await expect(image).toHaveAttribute('src', /^blob:/)
      await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
      await expect(preview.getByText(`Chú thích ${alt}`, { exact: true })).toBeVisible()
    }
    await preview.getByRole('button', { name: 'Đóng xem trước' }).click()
    await expect(preview.locator('img')).toHaveCount(0)
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
    await expect(page.getByRole('button', { name: 'Xuất bản', exact: true })).toBeEnabled()
    expect((await guest.request.get(`/api/v1/public/news/${slug}`)).status()).toBe(404)
    await confirm('Xuất bản')
    await expect(page.getByRole('alert')).toContainText('published images from this site')
    const editorUrl = page.url()
    await mediaLibrary.click()
    page.once('dialog', dialog => dialog.accept())
    await mediaCard.getByRole('button', { name: 'Xuất bản ảnh', exact: true }).click()
    await status('Đã xuất bản ảnh.')
    await page.goto(editorUrl)
    await confirm('Xuất bản')
    await status('Đã xuất bản.')

    const publicPage = await guest.newPage()
    await publicPage.goto(`/news/${slug}`)
    const published = publicPage.getByRole('heading', { name: 'Phần đã công khai', level: 2 })
    await expect(published).toBeVisible()
    await expect(publicPage.getByRole('heading', { name: 'Kiểm thử bài viết', level: 1 })).toBeVisible()
    await expect(publicPage).toHaveTitle(/Tiêu đề cho tìm kiếm/)
    await expect(publicPage.locator('meta[name="description"]')).toHaveAttribute('content', 'Mô tả cho tìm kiếm')
    await expect(publicPage.getByRole('img', { name: 'Ảnh trong bài', exact: true })).toHaveAttribute('src', publicMedia)
    await expect(publicPage.getByRole('img', { name: 'Ảnh bìa bài', exact: true })).toHaveAttribute('src', publicMedia)
    await editor.fill('Nội dung riêng')
    await page.getByLabel('Tiêu đề SEO', { exact: true }).fill('SEO riêng tư')
    await page.getByRole('button', { name: 'Gỡ ảnh bìa', exact: true }).click()
    await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
    await expect(page.getByRole('status')).toContainText('Đã lưu bản nháp')
    await publicPage.reload()
    await expect(published).toBeVisible()
    await expect(publicPage.getByText('Nội dung riêng', { exact: true })).toHaveCount(0)
    await expect(publicPage).toHaveTitle(/Tiêu đề cho tìm kiếm/)
    await expect(publicPage.getByRole('img', { name: 'Ảnh bìa bài', exact: true })).toBeVisible()

    await confirm('Gỡ xuất bản')
    await status('Đã gỡ xuất bản.')
    await confirm('Xóa bản nháp')
    await mediaLibrary.click()
    page.once('dialog', dialog => dialog.accept())
    await mediaCard.getByRole('button', { name: 'Gỡ ảnh công khai', exact: true }).click()
    await status('Đã gỡ ảnh công khai.')
    expect((await guest.request.get(publicMedia)).status()).toBe(404)
    await openMore(page)
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/admin\/login$/)
    await expect(editor).toHaveCount(0)
  } finally {
    await guest.close()
  }
})
