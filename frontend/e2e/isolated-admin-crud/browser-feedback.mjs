import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer as tlsServer, request as tlsRequest } from 'node:https'
import { request } from 'node:http'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const siteHost = 'petroleum-staging.xtremepc.vn'
const site = 'https://' + siteHost
const old = 'https://petroleum-engineering.netlify.app'
const entry = resolve(process.argv[2])
const playwright = await import(pathToFileURL(process.env.QA_PLAYWRIGHT).href)
const cert = readFileSync(process.env.QA_TLS_CERT)
const key = readFileSync(process.env.QA_TLS_KEY)
const port = 33219
const local = 'http://127.0.0.1:' + port
const env = {
  PATH: process.env.PATH, NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port),
  NUXT_STAGING_ENABLED: 'true', NUXT_ADMIN_ENABLED: 'true', NUXT_ADMIN_ORIGIN: site,
  NUXT_PUBLIC_SITE_ORIGIN: site, NUXT_PUBLIC_ALLOW_INDEXING: 'false',
  NUXT_API_UPSTREAM: 'https://petroleum-api-staging.xtremepc.vn',
}
const child = spawn(process.execPath, ['--import', new URL('./upstream.mjs', import.meta.url).pathname, entry],
  { env, stdio: ['ignore', 'inherit', 'inherit'] })
const tls = tlsServer({ key, cert }, (input, res) => {
  if (input.headers.host !== siteHost) return void res.writeHead(421).end()
  const proxy = request(local + input.url, { method: input.method, headers: {
    ...input.headers, 'x-forwarded-host': siteHost, 'x-forwarded-proto': 'https',
  } }, next => { res.writeHead(next.statusCode, next.headers); next.pipe(res) })
  proxy.on('error', () => res.writeHead(502).end())
  input.pipe(proxy)
})
function protectedResponse(status, headers, expected) {
  assert.equal(status, expected)
  assert.match(headers['cache-control'], /no-store/)
  assert.match(headers['x-robots-tag'], /noindex/)
  assert.ok(!headers['age'], 'admin cache hit')
}
let chrome
try {
  for (let n = 0; n < 50; ++n) {
    if (child.exitCode !== null) throw Error('Nitro exited')
    if (await fetch(local + '/api/v1/health/ready').then(r => r.ok).catch(() => false)) break
    if (n === 49) throw Error('Nitro failed readiness')
    await new Promise(r => setTimeout(r, 100))
  }
  await new Promise(r => tls.listen(0, '127.0.0.1', r))
  const loopback = tls.address().port
  chrome = await playwright.chromium.launch({ executablePath: process.env.QA_CHROMIUM, headless: true, args: [
    '--no-sandbox', '--no-proxy-server', '--disable-background-networking',
  ] })
  const context = await chrome.newContext()
  const page = await context.newPage()
  // The browser remains on the genuine logical HTTPS origin for cookies,
  // redirects and browser-generated Origin headers. Fulfil its network requests
  // only with bytes read over TLS from the local server, trusted by this exact
  // one-day fixture certificate; preserve each Set-Cookie response separately.
  let rawLoginCookies = []
  async function wire(page) {
  const cdp = await context.newCDPSession(page)
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  cdp.on('Fetch.requestPaused', async ({ requestId, request: req }) => {
    const u = new URL(req.url)
    if (u.origin !== site) return void await cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {})
    try {
      const output = await new Promise((good, bad) => {
        const headers = { ...req.headers, Host: siteHost }
        const body = req.postData
        if (body && !Object.keys(headers).some(name => name.toLowerCase() === 'content-length')) headers['Content-Length'] = Buffer.byteLength(body)
        const forwarded = tlsRequest({ host: '127.0.0.1', port: loopback, servername: siteHost, ca: cert,
          path: u.pathname + u.search, method: req.method, headers }, incoming => {
          const chunks = []
          incoming.on('data', chunk => chunks.push(chunk))
          incoming.on('end', () => good({ body: Buffer.concat(chunks), responseCode: incoming.statusCode,
            responseHeaders: incoming.rawHeaders.flatMap((v, i) => i % 2 === 0 ? [{ name: v, value: incoming.rawHeaders[i+1] }] : [])
              .filter(({ name }) => !['content-length', 'transfer-encoding', 'connection'].includes(name.toLowerCase()))
          }))
          incoming.on('error', bad)
        })
        forwarded.on('error', bad)
        forwarded.end(body)
      })
      if (req.method === 'POST' && u.pathname === '/api/v1/admin/session' && output.responseCode === 200) {
        rawLoginCookies = output.responseHeaders.filter(({ name }) => name.toLowerCase() === 'set-cookie')
      }
      await cdp.send('Fetch.fulfillRequest', { requestId, ...output, body: output.body.toString('base64') })
    } catch (error) {
      if (/Invalid InterceptionId|has been closed/.test(error.message)) return
      console.error('fixture bridge:', error.message)
      await cdp.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {})
    }
  })
  }
  await wire(page)
  const health = await page.goto(site + '/api/v1/health/ready')
  assert.equal(health.status(), 200)
  assert.deepEqual(await health.json(), { status: 'ok' })
  for (const path of ['/people', '/impact', '/news']) {
    const result = await page.goto(site + path)
    assert.equal(result.status(), 200)
    assert.match(result.headers()['x-robots-tag'], /noindex/)
  }
  const guard = await page.goto(site + '/admin/content')
  assert.equal(new URL(page.url()).pathname, '/admin/login')
  protectedResponse(guard.status(), guard.headers(), 200)
  await page.getByRole('heading', { name: 'Đăng nhập' }).waitFor()
  const result = await page.evaluate(async old => {
    const path = '/api/v1/admin/'
    const call = async (url, init) => {
      const rsp = await fetch(path + url, init)
      return { status: rsp.status, cache: rsp.headers.get('cache-control'), robots: rsp.headers.get('x-robots-tag') }
    }
    return [
      await call('content'),
      await call('content', { headers: { origin: old } }),
      await call('content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    ]
  }, old)
  protectedResponse(result[0].status, { 'cache-control': result[0].cache, 'x-robots-tag': result[0].robots }, 401)
  // Origin is browser-controlled; genuine old-origin header is injected only
  // into a local offline HTTP test, never by the production proxy.
  const stale = await fetch(local + '/api/v1/admin/session', { headers: { origin: old } })
  protectedResponse(stale.status, Object.fromEntries(stale.headers), 403)
  protectedResponse(result[2].status, { 'cache-control': result[2].cache, 'x-robots-tag': result[2].robots }, 403)
  const badSite = await fetch(local + '/api/v1/admin/session', { headers: { origin: site, 'sec-fetch-site': 'cross-site' } })
  protectedResponse(badSite.status, Object.fromEntries(badSite.headers), 403)

  assert.equal(await page.getByRole('textbox', { name: 'Mã site' }).count(), 0)
  await page.getByRole('textbox', { name: 'Email' }).fill('cms-fixture@example.invalid')
  await page.getByLabel('Mật khẩu').fill('WrongSyntheticPassword')
  const deniedLogin = page.waitForResponse(r => r.url() === site + '/api/v1/admin/session' && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  assert.equal((await deniedLogin).status(), 401)
  await page.getByRole('alert').filter({ hasText: 'Thông tin đăng nhập không hợp lệ.' }).waitFor({timeout:2500})
  assert.equal(new URL(page.url()).pathname, '/admin/login')
  assert.equal(await page.getByRole('textbox', { name: 'Email' }).inputValue(), 'cms-fixture@example.invalid')
  assert.equal(await page.getByLabel('Mật khẩu').inputValue(), '')

  await page.getByRole('textbox', { name: 'Email' }).fill('cms-fixture@example.invalid')
  await page.getByLabel('Mật khẩu').fill('SyntheticPassphrase1')
  const login = page.waitForResponse(r => r.url() === site + '/api/v1/admin/session' && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  const loginResponse = await login
  protectedResponse(loginResponse.status(), loginResponse.headers(), 200)
  await page.waitForURL(site + '/admin/content')
  const cookies = rawLoginCookies
  assert.equal(cookies.length, 2)
  for (const { value } of cookies) {
    assert.match(value, /^__Host-cms-(session|csrf)=/)
    assert.match(value, /;\s*Path=\/(?:;|$)/i)
    for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax']) assert.ok(value.includes(flag))
    assert.doesNotMatch(value, /;\s*Domain=/i)
  }
  const stored = await context.cookies()
  assert.equal(stored.filter(c => c.name.startsWith('__Host-cms-') && c.secure && c.httpOnly && c.sameSite === 'Lax'
    && c.path === '/' && c.domain === siteHost).length, 2)
  assert.equal(await page.evaluate(() => document.cookie.includes('__Host-cms-')), false)
  const reload = await page.reload()
  assert.equal(new URL(page.url()).pathname, '/admin/content')
  protectedResponse(reload.status(), reload.headers(), 200)
  const authenticated = await page.evaluate(async () => {
    const response = await fetch('/api/v1/admin/content')
    return { status: response.status, body: await response.json(),
      denied: await fetch('/api/v1/admin/content', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      }).then(r => r.status),
    }
  })
  assert.deepEqual(authenticated, { status: 200, body: { items: [], hasMore: false }, denied: 403 })
  const reopened=await context.newPage()
  await wire(reopened)
  await reopened.goto(site + '/admin/login')
  await reopened.waitForURL(site + '/admin/content')
  await reopened.close()
  const images = process.env.QA_SCREENSHOT_DIR
  const take = async name => { if (images) await page.screenshot({ path: resolve(images, name + '.png') }) }
  const toast = page.getByTestId('admin-toast')
  async function checkToast(text, tone) {
    await toast.filter({ hasText: text }).waitFor({ state: 'visible', timeout: 5500 })
    assert.equal(await toast.getAttribute('data-tone'), tone)
  }
  await page.setViewportSize({ width: 1280, height: 760 })
  await page.goto(site + '/admin/content/new')
  const title = page.getByLabel('Tiêu đề', { exact: true })
  const save = page.getByRole('button', { name: 'Lưu bản nháp', exact: true })
  await save.click()
  await checkToast('Kiểm tra ô được đánh dấu', 'error')
  await title.fill('FAIL fixture create')
  await save.click()
  await checkToast('Có lỗi', 'error')
  await title.fill('Research seminar: a sample news draft')
  await page.getByLabel('Tóm tắt', { exact: true }).fill('Illustration only. This draft does not describe an actual event.')
  await page.locator('[contenteditable=true]').first().fill('Write the article in English and cite the verified source.')
  await page.getByRole('button', { name: 'Đóng thông báo' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await take('01-viet-bai')
  await save.click()
  await page.waitForURL(site + '/admin/content/1')
  await checkToast('Đã tạo bản nháp.', 'success')
  await take('02-da-tao')
  await page.getByRole('button', { name: 'Đóng thông báo' }).click()
  await page.getByRole('button', { name: 'Xem trước', exact: true }).click()
  await page.getByRole('dialog').waitFor()
  await take('03-xem-truoc')
  await page.getByRole('button', { name: 'Đóng xem trước' }).click()
  await title.fill('FAIL fixture update')
  await save.click()
  await checkToast('Bản nháp đã thay đổi', 'error')
  assert.equal(await title.inputValue(), 'FAIL fixture update')
  await take('04-loi-luu')
  await title.fill('FAIL fixture delete')
  await save.click()
  await checkToast('Đã lưu bản nháp.', 'success')
  page.on('dialog', dialog => dialog.accept())
  const remove = page.getByRole('button', { name: 'Xóa bản nháp', exact: true })
  await remove.click()
  await checkToast('Bản nháp đã thay đổi', 'error')
  assert.equal(new URL(page.url()).pathname, '/admin/content/1')
  await title.fill('Research seminar: revised sample draft')
  await save.click()
  await checkToast('Đã lưu bản nháp.', 'success')
  await page.getByRole('button', { name: 'Xuất bản', exact: true }).click()
  await checkToast('Đã xuất bản.', 'success')
  await page.getByRole('button', { name: 'Gỡ xuất bản', exact: true }).click()
  await checkToast('Đã gỡ xuất bản.', 'success')
  await page.goto(site + '/admin/content/2')
  await checkToast('Có lỗi', 'error')
  await page.goto(site + '/admin/content')
  await page.getByRole('link', { name: 'Sửa Research seminar: revised sample draft' }).click()
  await checkToast('Đã mở nội dung.', 'success')
  await page.setViewportSize({ width: 390, height: 844 })
  await remove.click()
  await page.waitForURL(site + '/admin/content')
  await checkToast('Đã xóa bản nháp khỏi danh sách.', 'success')
  await take('05-da-xoa-tren-dien-thoai')
  await page.getByText('Chưa có trang hoặc bài viết.').waitFor()
  await page.goto(site + '/admin/media')
  await page.getByText('Chưa có tệp.').waitFor()
  await page.getByRole('button', { name: 'Tải lại thư viện', exact: true }).click()
  await checkToast('Đã tải lại thư viện.', 'success')
  await page.goto(site + '/admin/guide')
  assert.equal(await page.locator('#ban-nhap figure').count(), 4)
  const screenshots = await page.locator('#ban-nhap img').evaluateAll(imgs => imgs.map(i => i.getAttribute('src')))
  for (const src of screenshots) assert.equal((await page.goto(site + src)).status(), 200)
  console.log('PASS Chromium: create/read/update/archive success and errors, required input, route persistence, preview and mobile toast.')
} finally {
  await chrome?.close()
  tls.close()
  child.kill('SIGTERM')
}
