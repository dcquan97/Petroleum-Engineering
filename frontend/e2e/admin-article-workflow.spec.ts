import { test, expect } from '@playwright/test'

const key = '11111111-1111-4111-8111-111111111111'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA9sAAAAASUVORK5CYII=', 'base64')
const asset = { id: 10, key, label: 'Private fixture', mediaType: 'image/png', byteSize: png.length, published: false }

test('article cover upload stays private and allowed rich paste survives the editor', async ({ page }) => {
  let uploaded = false
  let postedCoverKey = ''
  let unexpectedWrite = false
  let credentialed = false
  await page.route('**/api/v1/admin/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    if (path.endsWith('/session')) {
      if (method === 'POST') credentialed = true
      return route.fulfill({ json: { identity: credentialed ? { role: 'editor', site: { name: 'Demo', slug: 'demo' } } : null, csrfToken: 'a'.repeat(43) } })
    }
    if (path.endsWith('/content') && method === 'GET') return route.fulfill({ json: { items: [], hasMore: false } })
    if (path.endsWith('/media') && method === 'GET') return route.fulfill({ json: { assets: uploaded ? [asset] : [] } })
    if (path.endsWith('/media') && method === 'POST') {
      uploaded = true
      return route.fulfill({ json: { asset } })
    }
    if (path.endsWith('/media/10/file') && method === 'GET') return route.fulfill({ body: png, contentType: 'image/png' })
    if (path.endsWith('/content') && method === 'POST') {
      postedCoverKey = request.postDataJSON()?.item?.article_document?.cover?.key
      return route.fulfill({ status: 422, json: { messages: ['Fixture received without creating a record.'] } })
    }
    if (method !== 'GET') unexpectedWrite = true
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill('demo')
  await page.getByLabel('Email').fill('editor@example.test')
  await page.getByLabel('Mật khẩu').fill('fixture-only')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await page.getByRole('link', { name: 'Viết bài', exact: true }).click()
  await page.getByLabel('Tiêu đề', { exact: true }).fill('News fixture')
  await page.getByLabel('Tóm tắt', { exact: true }).fill('A short lead.')
  const editor = page.getByRole('textbox', { name: 'Nội dung văn bản' })
  await editor.click()
  await editor.evaluate((element) => {
    const data = new DataTransfer()
    data.setData('text/plain', 'Seminar overview\nFirst item\nSource')
    data.setData('text/html', '<h2 style="color:red;font-family:serif">Seminar overview</h2><ul><li>First item</li></ul><p><a href="https://example.test/report" style="color:red">Source</a> <a href="http://example.test">Plain label</a></p>')
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await expect(editor.locator('h2')).toHaveText('Seminar overview')
  await expect(editor.locator('ul li')).toHaveText('First item')
  await expect(editor.locator('a')).toHaveAttribute('href', 'https://example.test/report')
  await expect(editor.locator('[style], font')).toHaveCount(0)
  await expect(editor).toContainText('Plain label')
  await page.getByRole('button', { name: 'Chọn ảnh bìa' }).click()
  await page.getByLabel('Nhãn ảnh tải lên').fill('Private fixture')
  await page.getByLabel('Tệp ảnh bìa mới').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('button', { name: 'Tải lên ảnh riêng tư' }).click()
  await expect(page.getByRole('img', { name: 'Private fixture' })).toBeVisible()
  await page.getByLabel('Văn bản thay thế').fill('Cover illustration')
  await page.getByLabel('Chú thích ảnh').fill('Illustration, rather than a photo.')
  await page.getByRole('button', { name: 'Áp dụng ảnh bìa' }).click()
  await page.getByRole('button', { name: 'Lưu bản nháp' }).click()
  await expect(page.getByRole('alert')).toHaveText('Fixture received without creating a record.')
  expect(postedCoverKey).toBe(key)
  expect(unexpectedWrite).toBe(false)
})

test('public status is verified and cover approval is never sent to the old backend', async ({ page }) => {
  let credentialed = false
  let captured: Record<string, unknown> | undefined
  const document = {
    version: 2, cover: { key, alt: 'Cover', caption: '' },
    doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Updated body.' }] }] },
  }
  const item = { id: 20, kind: 'post', slug: 'approved-fixture', title: 'Saved draft title', summary: 'Lead', body: 'Updated body.', status: 'published', version: 4, articleDocument: document }
  let liveTitle = 'Older public title'
  await page.route('**/api/v1/public/news/approved-fixture', route => route.fulfill({ json: {
    state: 'ready', record: { slug: item.slug, title: liveTitle, summary: item.summary, paragraphs: [item.body], articleDocument: document },
  } }))
  await page.route('**/api/v1/admin/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    if (path.endsWith('/session')) {
      if (method === 'POST') credentialed = true
      return route.fulfill({ json: { identity: credentialed ? { role: 'publisher', site: { name: 'Demo', slug: 'demo' } } : null, csrfToken: 'a'.repeat(43) } })
    }
    if (path.endsWith('/content') && method === 'GET') return route.fulfill({ json: { items: [item], hasMore: false } })
    if (path.endsWith('/content/20') && method === 'GET') return route.fulfill({ json: { item } })
    if (path.endsWith('/content/20/publish') && method === 'POST') {
      captured = request.postDataJSON()
      liveTitle = item.title
      return route.fulfill({ json: { item: { ...item, version: 5, publishCoverWithPost: true } } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill('demo')
  await page.getByLabel('Email').fill('publisher@example.test')
  await page.getByLabel('Mật khẩu').fill('fixture-only')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await page.getByRole('link', { name: 'Sửa Saved draft title' }).click()
  await expect(page.getByText('Đã lưu bản nháp. Bản công khai có thể khác bản lưu.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mở bài công khai' })).toHaveAttribute('href', '/news/approved-fixture')
  await expect(page.getByRole('checkbox', { name: 'Công khai ảnh bìa cùng bài viết' })).toHaveCount(0)
  page.on('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Xuất bản lại' }).click()
  await expect(page.getByText('Đã xuất bản. Bản lưu trùng với nội dung công khai.')).toBeVisible()
  expect(captured).toEqual({ version: 4 })
  const approval = page.getByRole('checkbox', { name: 'Công khai ảnh bìa cùng bài viết' })
  await expect(approval).not.toBeChecked()
  await approval.check()
  await page.getByRole('button', { name: 'Xuất bản lại' }).click()
  await expect.poll(() => captured).toEqual({ version: 5, publish_cover_key: key })
})
