import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function login(page: Page, role: 'editor' | 'publisher' | 'site_admin') {
  const site = process.env.CMS_E2E_SITE
  const prefix = { editor: 'EDITOR_', publisher: '', site_admin: 'SITE_ADMIN_' }[role]
  const email = process.env[`CMS_E2E_${prefix}EMAIL`]
  const password = process.env[`CMS_E2E_${prefix}PASSWORD`]
  if (process.env.CMS_E2E_WRITE !== 'true' || !site || !email || !password) throw new Error('Disposable write fixtures required.')
  await page.goto('/admin/login')
  await page.getByLabel('Mã site').fill(site)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/content$/)
}

test('fixed page rejects stale writes, missing CSRF and editor publication', async ({ page, browser, baseURL }) => {
  await login(page, 'editor')
  const other = await browser.newContext({ baseURL })
  const guest = await browser.newContext({ baseURL })
  try {
    await page.goto('/admin/pages/about')
    const title = page.getByLabel('Tiêu đề đầu trang')
    const saved = page.getByText('Đã lưu bản nháp.', { exact: true })
    const original = `P0 draft ${randomUUID()}`
    await title.fill(original)
    await page.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click()
    await expect(saved).toBeVisible()

    const second = await other.newPage()
    await login(second, 'editor')
    await second.goto('/admin/pages/about')
    await expect(second.getByLabel('Tiêu đề đầu trang')).toHaveValue(original)
    await title.fill(`${original} first writer`)
    await page.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click()
    await expect(saved).toBeVisible()

    await second.getByLabel('Tiêu đề đầu trang').fill(`${original} stale writer`)
    const conflict = second.waitForResponse(response => response.request().method() === 'PATCH' && /\/api\/v1\/admin\/content\/\d+$/.test(response.url()))
    await second.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click()
    expect((await conflict).status()).toBe(409)
    await expect(second.getByRole('alert')).toBeVisible()
    second.once('dialog', dialog => dialog.accept())
    await second.getByRole('button', { name: 'Tải lại bản đã lưu' }).click()
    await expect(second.getByLabel('Tiêu đề đầu trang')).toHaveValue(`${original} first writer`)

    const registry = await page.request.get('/api/v1/admin/pages/about')
    expect(registry.ok()).toBeTruthy()
    const { item } = await registry.json()
    const origin = new URL(page.url()).origin
    const session = await page.request.get('/api/v1/admin/session')
    expect(session.ok()).toBeTruthy()
    const { csrfToken, identity } = await session.json()
    expect(identity.role).toBe('editor')
    const withoutCsrf = await page.request.patch(`/api/v1/admin/content/${item.id}`, {
      headers: { Origin: origin }, data: { item: { title: 'Unexpected change' }, version: item.version },
    })
    expect(withoutCsrf.status()).toBe(403)
    const invalidPublication = await page.request.post(`/api/v1/admin/content/${item.id}/publish`, {
      headers: { Origin: origin, 'X-CSRF-Token': csrfToken }, data: { version: item.version },
    })
    expect(invalidPublication.status()).toBe(403)
    expect((await invalidPublication.json()).error).toBe('forbidden')
    expect((await guest.request.get('/api/v1/public/pages/about')).status()).toBe(404)
  } finally {
    await other.close()
    await guest.close()
  }
})

test('an unpublished hero is visible only through the authenticated preview', async ({ page, browser, baseURL }) => {
  await login(page, 'publisher')
  const guest = await browser.newContext({ baseURL })
  try {
    const origin = new URL(page.url()).origin
    const session = await page.request.get('/api/v1/admin/session')
    expect(session.ok()).toBeTruthy()
    const { csrfToken } = await session.json()
    const label = `P0 hero ${randomUUID()}`
    const upload = await page.request.post('/api/v1/admin/media', {
      headers: { Origin: origin, 'X-CSRF-Token': csrfToken, 'Content-Type': 'image/webp', 'X-Media-Label': encodeURIComponent(label) },
      data: Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAMAAgA0JaACdLoB+AADsAD+8MQL/yC5YXXI1/8gP+QH/ID/+PIAAAA=', 'base64'),
    })
    expect(upload.status()).toBe(201)
    const { asset } = await upload.json()
    expect(asset).toMatchObject({ published: false, mediaType: 'image/png' })
    await page.goto('/admin/pages/home')
    await page.getByText('Hero và nút hành động', { exact: true }).click()
    await page.getByLabel('Ảnh hero PNG').selectOption(asset.key)
    await page.getByLabel('Mô tả ảnh hero').fill('Private P0 hero fixture')
    const frame = page.getByRole('region', { name: 'Khung xem trước' })
    const image = frame.getByRole('img', { name: 'Private P0 hero fixture' })
    await expect(image).toHaveAttribute('src', /^blob:/)
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    expect((await guest.request.get(`/api/v1/public/media/${asset.key}`)).status()).toBe(404)
    expect((await guest.request.get(`/api/v1/admin/media/${asset.id}/file`)).status()).toBe(401)
  } finally {
    await guest.close()
  }
})

test('website settings preview applies unsaved branding without changing the public site', async ({ page, browser, baseURL }) => {
  await login(page, 'site_admin')
  const guest = await browser.newContext({ baseURL })
  try {
    await page.goto('/admin/website')
    const name = `P0 private brand ${randomUUID()}`
    await page.getByLabel('Tên website').fill(name)
    await page.getByLabel('Trang xem trước').selectOption('research')
    const frame = page.getByRole('region', { name: 'Khung xem trước' })
    await expect(frame.getByText(name, { exact: true }).first()).toBeVisible()
    const publicPage = await guest.newPage()
    const response = await publicPage.goto('/research')
    expect(response?.ok()).toBeTruthy()
    expect(await response!.text()).not.toContain(name)
    const publicHeading = await publicPage.getByRole('heading', { level: 1 }).textContent()
    expect(publicHeading?.trim()).toBeTruthy()
    await expect(frame.getByRole('heading', { level: 1 })).toHaveText(publicHeading!.trim())
    await page.getByLabel('Kích thước').selectOption('tablet')
    await expect(frame.locator('.visual-preview-width')).toHaveCSS('width', '768px')
    await page.getByLabel('Cài đặt xem trước').selectOption('published')
    await expect(frame.getByText(name, { exact: true })).toHaveCount(0)
    await expect(frame.getByRole('heading', { level: 1 })).toHaveText(publicHeading!.trim())
  } finally {
    await guest.close()
  }
})

test('SSR login does not expose credentials before hydration', async ({ browser, baseURL }) => {
  test.setTimeout(60000)
  for (const action of ['click', 'enter']) {
    const context = await browser.newContext({
      baseURL, javaScriptEnabled: false
    })
    try {
      const page = await context.newPage()
      const marker = `fixture-${randomUUID()}`
      let leaked = false
      page.on('request', request => {
        if ([request.url(), request.postData(), request.headers().referer]
          .some(value => value?.includes(marker))) leaked = true
      })
      await page.goto('/admin/login')
      await page.getByLabel('Mã site').fill(marker)
      await page.getByLabel('Email').fill(`${marker}@fixture.test`)
      await page.getByLabel('Mật khẩu').fill(marker)
      const submit = page.getByRole('button', {
        name: 'Đăng nhập', exact: true
      })
      if (await submit.isEnabled()) {
        await Promise.all([
          page.waitForNavigation({ timeout: 10000 }),
          action === 'click' ? submit.click() :
            page.getByLabel('Mật khẩu').press('Enter')
        ])
      }
      expect(leaked).toBe(false)
      expect(page.url().includes(marker)).toBe(false)
    } finally {
      await context.close()
    }
  }
})
