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
const port = Number(process.env.QA_GUIDE_PORT || 33227)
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
  context.setDefaultTimeout(10000)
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
        const body = req.postDataEntries?.length && req.postDataEntries.every(e => e.bytes) ? Buffer.concat(req.postDataEntries.map(e => Buffer.from(e.bytes, 'base64'))) : req.postData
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
  // Real rendered controls only: capture the content bounds, never the height
  // of a stretched grid cell. This keeps labels legible in the handbook.
  async function region(name, first, last) {
    if (!images) return
    const prior=page.viewportSize()
    for (const [suffix,width] of [['',700],['-mobile',390]]) {
    await page.setViewportSize({width,height:960})
    await first.scrollIntoViewIfNeeded()
    const a=await first.boundingBox(), b=await last.boundingBox()
    const rect=await page.evaluate(()=>({x:scrollX,y:scrollY,w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}))
    const left=Math.max(0,Math.min(a.x,b.x)+rect.x-10), top=Math.max(0,Math.min(a.y,b.y)+rect.y-10)
    const right=Math.min(rect.w,Math.max(a.x+a.width,b.x+b.width)+rect.x+10)
    const bottom=Math.min(rect.h,Math.max(a.y+a.height,b.y+b.height)+rect.y+(name==='08-xuat-ban-ro-net'?3:8))
    await page.screenshot({path:resolve(images,name+suffix+'.png'),clip:{x:left,y:top,width:right-left,height:bottom-top},fullPage:true,style:'.admin-sidebar,[data-testid="admin-toast"]{visibility:hidden!important}'})
    }
    await page.setViewportSize(prior)
  }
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
  await page.setViewportSize({width:700,height:960})
  await region('v7-viet-nhap', page.locator('label').filter({has:title}), page.locator('label').filter({has:page.getByLabel('Tóm tắt',{exact:true})}))
  await page.setViewportSize({width:1280,height:760})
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
  // Synthetic cover from intake to public view (all network responses local).
  await page.setViewportSize({ width: 1200, height: 820 })
  await page.getByLabel('Nhãn tệp').fill('Ảnh minh họa bản tin')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width=480; c.height=160
    const x=c.getContext('2d'); x.fillStyle='#0d4657'; x.fillRect(0,0,480,160)
    x.fillStyle='#91e3db'; x.fillRect(28,38,4,85); x.font='bold 26px sans-serif'
    x.fillText('RESEARCH SEMINAR',48,82); x.font='15px sans-serif'; x.fillText('Sample illustration · CMS guide',49,109)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.locator('input[type=file]').setInputFiles({name:'sample-seminar.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
  await page.getByRole('button',{name:'Tải lên',exact:true}).click()
  await checkToast('Đã tải lên ở chế độ riêng tư.', 'success')
  await take('06-tai-anh')
  await page.getByRole('button',{name:'Xuất bản ảnh',exact:true}).click()
  await checkToast('Đã xuất bản ảnh.', 'success')
  await page.goto(site+'/admin/content/new')
  await title.fill('Research seminar: sample for editors')
  await page.getByLabel('Tóm tắt',{exact:true}).fill('This is a fictional example for the Petroleum editorial handbook.')
  await page.locator('[contenteditable=true]').first().fill('A sample paragraph for checking the article layout.')
  await page.getByRole('button',{name:'Chọn ảnh bìa'}).click()
  await page.getByRole('group',{name:'Thư viện ảnh'}).locator('select').selectOption({label:'Ảnh minh họa bản tin · Công khai'})
  await page.getByLabel('Văn bản thay thế').fill('Illustration for a sample research seminar')
  await page.getByLabel('Chú thích ảnh').fill('Example image for the CMS guide.')
  await page.setViewportSize({width:700,height:960})
  await region('v7-anh-bia', page.locator('label').filter({has:page.getByLabel('Văn bản thay thế')}), page.getByRole('button',{name:'Áp dụng ảnh bìa'}).locator('..'))
  if(images) await page.getByRole('group',{name:'Thư viện ảnh'}).screenshot({path:resolve(images,'07-gan-anh-bia.png')})
  await page.getByRole('button',{name:'Áp dụng ảnh bìa'}).click()
  await save.click()
  await page.waitForURL(site+'/admin/content/1')
  await page.getByRole('button',{name:'Xuất bản',exact:true}).click()
  await checkToast('Đã xuất bản.', 'success')
  const published=page.getByRole('link',{name:'Mở bài công khai'})
  await published.waitFor({timeout:8000})
  if(images) await page.locator('.admin-panel').filter({has:page.getByRole('heading',{name:'Quy trình',exact:true})}).screenshot({path:resolve(images,'08-xuat-ban.png')})
  const workflow=page.locator('.admin-panel').filter({has:page.getByRole('heading',{name:'Quy trình',exact:true})})
  await region('08-xuat-ban-ro-net',workflow.getByRole('heading'),workflow.getByRole('button',{name:'Gỡ xuất bản'}).locator('..'))
  const href=await published.getAttribute('href')
  const guest=await context.newPage(); await wire(guest)
  await context.clearCookies()
  await guest.goto(new URL(href,site).href)
  await guest.getByRole('heading',{name:'Research seminar: sample for editors'}).waitFor()
  await guest.getByAltText('Illustration for a sample research seminar').waitFor()
  assert.ok(await guest.getByAltText('Illustration for a sample research seminar').evaluate(i=>i.complete && i.naturalWidth>0))
  if(images) await guest.screenshot({path:resolve(images,'09-kiem-tra-bai.png')})
  await guest.close()
  async function signIn(email) {
    await page.goto(site+'/admin/login'); await page.getByLabel('Email').fill(email)
    await page.getByLabel('Mật khẩu').fill('SyntheticPassphrase1')
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click()
    await page.waitForURL(site+'/admin/content')
  }
  await page.goto(site+'/admin/guide/thu-vien')
  await page.waitForURL(site+'/admin/login')
  await signIn('cms-fixture@example.invalid')
  await page.setViewportSize({width:700,height:960})
  await page.goto(site+'/admin/pages/about')
  const pageTitle=page.getByLabel('Tiêu đề đầu trang')
  await pageTitle.fill('About Petroleum Engineering')
  const titleLabel=page.locator('label').filter({has:pageTitle})
  const summaryLabel=page.locator('label').filter({has:page.getByLabel('Mô tả',{exact:true})})
  await region('v7-chinh-sua-trang',titleLabel,summaryLabel)
  const mode=page.getByLabel('Phiên bản xem trước')
  await mode.waitFor()
  await region('v7-luu-trang',page.getByRole('button',{name:'Lưu bản nháp',exact:true}).locator('..'),page.locator('label').filter({has:mode}))
  if(process.env.QA_CAPTURE_ONLY==='yes'){console.log('Captured five focused UI screenshot sources.')}
  else {
  const root='/admin/guide', pages=root+'/quan-ly-trang', posts=root+'/dang-bai'
  await page.goto(site+root)
  await page.waitForURL(site+pages)
  const nav=page.getByRole('navigation',{name:'Chuyên mục hướng dẫn'})
  assert.deepEqual(await nav.getByRole('link').allTextContents(),['Chỉnh sửa trang','Viết và đăng bài'])
  await nav.getByRole('link',{name:'Viết và đăng bài'}).click()
  await page.waitForURL(site+posts)
  await page.goBack(); await page.waitForURL(site+pages)
  await page.reload(); await page.getByRole('heading',{name:'Chỉnh sửa trang',exact:true}).waitFor()
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:844})
    for (const [route,count] of [[pages,2],[posts,3]]) {
      await page.goto(site+route)
      await page.waitForURL(site+route)
      assert.equal(await nav.locator('a[aria-current=page]').count(),1)
      assert.equal(await nav.getByRole('link').count(),2)
      assert.ok(await nav.getByRole('link').first().isVisible() && await nav.getByRole('link').last().isVisible())
      const all=page.locator('.guide-shell figure img')
      assert.equal(await all.count(),count)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),'guide overflows width '+width)
      for(const img of await all.all()){
        await img.scrollIntoViewIfNeeded()
        const frame=await img.evaluate(async i=>{
          await i.decode()
          const b=i.getBoundingClientRect(), a=i.closest('a').getBoundingClientRect()
          return {name:new URL(i.currentSrc).pathname,complete:i.complete,nw:i.naturalWidth,nh:i.naturalHeight,
            w:Math.round(b.width),h:Math.round(b.height),overlap:b.top<innerHeight && b.bottom>0,
            fit:b.x>=0 && b.right<=innerWidth+1,badAnchor:Math.abs(a.width-b.width)>2}
        })
        console.log('GUIDE-IMAGE '+width+' '+JSON.stringify(frame))
        assert.ok(frame.complete && frame.nw>=250 && frame.nh>=115 && frame.overlap && frame.fit && !frame.badAnchor,JSON.stringify(frame))
        assert.ok(frame.w>=195 && frame.h>=80 && frame.h/frame.w<1.10,'bad visible size '+JSON.stringify(frame))
        assert.ok(Math.abs(frame.w/frame.h-frame.nw/frame.nh)<0.08,'distorted '+JSON.stringify(frame))
        assert.equal(frame.name.endsWith('-mobile.webp'),width<=480)
      }
      if(images && [390,1280].includes(width)) {
        await page.locator('.guide-shell').scrollIntoViewIfNeeded()
        await page.evaluate(()=>window.scrollTo(0,0))
        await take('guide-'+route.split('/').pop()+'-'+width)
      }
    }
  }
  for(const [old,target] of [['/xuat-ban',posts],['/ban-nhap',posts],['/thu-vien',posts],['/website',pages],['/hoc-thuat',pages],['#bat-dau-tin-tuc',posts],['#thu-vien',posts],['#phien-ban',pages],['#website',pages]]) {
    await page.goto(site+root+old); await page.waitForURL(site+target)
  }
  await context.clearCookies()
  for(const path of [root,pages,posts,root+'/xuat-ban',root+'/website']){
    const guard=await fetch(local+path,{redirect:'manual',headers:{host:siteHost,'x-forwarded-host':siteHost,'x-forwarded-proto':'https'}})
    assert.ok([302,303].includes(guard.status),path+' should redirect directly')
    assert.equal(new URL(guard.headers.get('location'),site).pathname,'/admin/login')
    console.log('GUEST '+path+' -> '+guard.status+' /admin/login')
    await page.goto(site+path); await page.waitForURL(site+'/admin/login')
  }
  await signIn('editor@example.invalid')
  await page.goto(site+posts)
  await page.getByText('Tài khoản biên tập không có nút Xuất bản.',{exact:false}).waitFor()
  assert.equal(await page.locator('.guide-shell figure img').count(),2)
  await page.goto(site+pages)
  await page.getByText('Tài khoản biên tập chỉ lưu nháp.',{exact:false}).waitFor()
  console.log('PASS guide: 2 tasks, 4 widths, 20 image decodes + visible geometry, desktop/mobile sources, guest/editor/admin, legacy redirects, history, cover and real guest article.')
  console.log('PASS Chromium: create/read/update/archive success and errors, required input, route persistence, preview and mobile toast.')
  }
} finally {
  await chrome?.close()
  tls.close()
  child.kill('SIGTERM')
}
