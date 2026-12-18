import { randomBytes } from 'node:crypto'
import { parseArticleDocument } from '../../lib/article-document.ts'
import { articlePreviewParagraphs } from '../../lib/article-preview.ts'

const site = 'https://petroleum-staging.xtremepc.vn'
const upstream = 'https://petroleum-api-staging.xtremepc.vn'
const identity = { role: 'site_admin', site: { slug: 'petroleum-staging', name: 'Petroleum · dữ liệu minh họa' } }
const token = () => randomBytes(32).toString('base64url')
const sessions = new Map()
let asset
const exampleKey = '18aa0011-22bb-4ccc-8ddd-000000001806'
let imageBytes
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
  if (record?.status === 'published' && path === '/api/v1/public/news/' + record.slug) {
    return json({ record: { ...record, publishedAt: '2024-03-19T12:00:00Z', reviewedAt: '2024-03-19T12:00:00Z', verificationStatus: 'approved', paragraphs: articlePreviewParagraphs(record.body) } })
  }
  if (asset?.published && (path === '/api/v1/public/media/' + exampleKey ||
    record?.status === 'published' && path === '/api/v1/public/news/' + record.slug + '/cover/' + exampleKey))
    return new Response(imageBytes, { headers: { 'Content-Type': 'image/png' } })
  if (!path.startsWith('/api/v1/admin/')) return json({ error: 'not_found' }, 404)
  if ((headers.has('origin') && headers.get('origin') !== site)
     || (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin'))
    return json({ error: 'fixture_upstream_origin_rejected' }, 403)
  const cookie = Object.fromEntries((headers.get('cookie') || '').split('; ').filter(line => line.includes('=')).map(line => line.split('=')))
  const csrf = cookie['__Host-cms-csrf']
  const session = cookie['__Host-cms-session']
  const from = sessions.get(session) ?? null
  if (method !== 'GET' && (headers.get('origin') !== site || !csrf || headers.get('x-csrf-token') !== csrf))
    return json({ error: 'fixture_upstream_csrf_rejected' }, 403)
  if (path === '/api/v1/admin/session') {
    if (method === 'GET') {
      const next = csrf || token()
      return json({ csrfToken: next, identity: from }, 200, csrf ? [] : [secure('csrf', next)])
    }
    const credentials = JSON.parse(init.body)
    if (credentials.site !== 'petroleum-staging' || !['cms-fixture@example.invalid', 'editor@example.invalid'].includes(credentials.email)
       || credentials.password !== 'SyntheticPassphrase1') return json({ error: 'invalid_login' }, 401)
    const next = token(), newSession = token()
    const member = { ...identity, role: credentials.email.startsWith('editor@') ? 'editor' : 'site_admin' }
    sessions.set(newSession, member)
    return json({ csrfToken: next, identity: member }, 200, [secure('session', newSession), secure('csrf', next)])
  }
  if (!from) return json({ error: 'unauthenticated' }, 401)
  const fields = data => ({
    title: data.title, body: parseArticleDocument(data.article_document)?.body ?? data.body ?? '', summary: data.summary ?? '',
    ...(data.article_document ? { articleDocument: data.article_document } : {}),
  })
  if (path === '/api/v1/admin/media' && method === 'POST') {
    imageBytes = new Uint8Array(init.body)
    if (imageBytes.length === 0 || imageBytes[0] !== 137) return json({error:'invalid_image'},422)
    asset = { id: 1, key: exampleKey, label: decodeURIComponent(headers.get('x-media-label')), byteSize: imageBytes.length, mediaType: 'image/png', published: false }
    return json({ asset }, 201)
  }
  if (path === '/api/v1/admin/media/1/publish' && asset && method === 'POST') {
    asset = { ...asset, published: true }
    return json({ asset })
  }
  if (asset && path === '/api/v1/admin/media/1/file') return new Response(imageBytes, { headers: { 'Content-Type': 'image/png' } })
  const data = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
  if (method === 'GET' && path === '/api/v1/admin/pages') return json({pages:{about:'draft'}})
  if (method === 'GET' && path === '/api/v1/admin/pages/about') return json({
    item: {id:51, kind:'page', slug:'about', status:'draft', version:2, title:'About the programme', summary:'A guide for prospective students.', body:'Programme overview.', visualLayout:{version:1,bodyVisible:true}},
    archived:false,published:null,website:null,collection:{records:[]}
  })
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
  if (path === '/api/v1/admin/media' && method === 'GET') return json({ assets: asset ? [asset] : [] })
  return json({ error: 'not_found' }, 404)
}
