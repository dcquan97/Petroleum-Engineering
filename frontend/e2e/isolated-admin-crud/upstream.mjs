import { randomBytes } from 'node:crypto'

const site = 'https://petroleum-staging.xtremepc.vn'
const upstream = 'https://petroleum-api-staging.xtremepc.vn'
const identity = { role: 'site_admin', site: { slug: 'petroleum-staging', name: 'Petroleum · dữ liệu minh họa' } }
const token = () => randomBytes(32).toString('base64url')
const sessions = new Set()
let record = null
const secure = (name, value) => `__Host-cms-${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800`
const json = (data, status = 200, cookies = []) => {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  for (const line of cookies) headers.append('Set-Cookie', line)
  return new Response(JSON.stringify(data), { status, headers })
}
// This shim is loaded ONLY via --import on the local QA server. It accepts no
// network access; production starts Nitro with no shim or fixture credentials.
globalThis.fetch = async function(input, init) {
  const url = new URL(input instanceof Request ? input.url : input)
  if (url.origin !== upstream) throw new Error('fixture upstream origin does not match')
  const headers = new Headers(init?.headers)
  const method = init?.method || 'GET'
  const path = url.pathname
  if (path === '/api/v1/health/ready') return json({ status: 'ok' })
  if (path === '/api/v1/public/news') return json({ records: [] })
  if (!path.startsWith('/api/v1/admin/')) return json({ error: 'not_found' }, 404)
  if ((headers.has('origin') && headers.get('origin') !== site)
     || (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin'))
    return json({ error: 'fixture_upstream_origin_rejected' }, 403)
  const cookie = Object.fromEntries((headers.get('cookie') || '').split('; ').filter(line => line.includes('=')).map(line => line.split('=')))
  const csrf = cookie['__Host-cms-csrf']
  const session = cookie['__Host-cms-session']
  const from = sessions.has(session) ? identity : null
  if (method !== 'GET' && (headers.get('origin') !== site || !csrf || headers.get('x-csrf-token') !== csrf))
    return json({ error: 'fixture_upstream_csrf_rejected' }, 403)
  if (path === '/api/v1/admin/session') {
    if (method === 'GET') {
      const next = csrf || token()
      return json({ csrfToken: next, identity: from }, 200, csrf ? [] : [secure('csrf', next)])
    }
    const credentials = JSON.parse(init.body)
    if (credentials.site !== 'petroleum-staging' || credentials.email !== 'cms-fixture@example.invalid'
       || credentials.password !== 'SyntheticPassphrase1') return json({ error: 'invalid_login' }, 401)
    const next = token(), newSession = token()
    sessions.add(newSession)
    return json({ csrfToken: next, identity }, 200, [secure('session', newSession), secure('csrf', next)])
  }
  if (!from) return json({ error: 'unauthenticated' }, 401)
  const fields = data => ({
    title: data.title, body: data.body ?? '', summary: data.summary ?? '',
    ...(data.article_document ? { articleDocument: data.article_document } : {}),
  })
  const data = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
  if (path === '/api/v1/admin/content') {
    if (method === 'GET') {
      if (url.searchParams.get('q') === 'fixture-list-error') return json({ error: 'upstream_unavailable' }, 503)
      return json({ items: record ? [record] : [], hasMore: false })
    }
    if (method === 'POST') {
      if (data.item.title === 'FAIL fixture create') return json({ error: 'invalid_content' }, 422)
      record = { ...fields(data.item), id: 1, version: 1, kind: data.item.kind, slug: data.item.slug, status: 'draft' }
      return json({ item: record }, 201)
    }
  }
  if (path === '/api/v1/admin/content/2') return json({ error: 'not_found' }, 404)
  if (path === '/api/v1/admin/content/1/publish' && method === 'POST' && record) {
    if (record.title === 'FAIL fixture publish') return json({ error: 'invalid_content' }, 422)
    record = { ...record, status: 'published', version: record.version + 1 }
    return json({ item: record })
  }
  if (path === '/api/v1/admin/content/1/unpublish' && method === 'POST' && record) {
    record = { ...record, status: 'draft', version: record.version + 1 }
    return json({ item: record })
  }
  if (path === '/api/v1/admin/content/1/revisions') return json({ revisions: [] })
  if (path === '/api/v1/admin/content/1' && record) {
    if (method === 'GET') return json({ item: record })
    if (method === 'PATCH') {
      if (data.item.title === 'FAIL fixture update') return json({ error: 'version_conflict' }, 409)
      record = { ...record, ...fields(data.item), version: record.version + 1 }
      return json({ item: record })
    }
    if (method === 'DELETE') {
      if (record.title === 'FAIL fixture delete') return json({ error: 'version_conflict' }, 409)
      record = null
      return json({ archived: true })
    }
  }
  if (path === '/api/v1/admin/media' && method === 'GET') return json({ assets: [] })
  return json({ error: 'not_found' }, 404)
}
