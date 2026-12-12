import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { matchesMediaSignature, mediaPath, mediaUploadType, parsePublicWebsite, safeMenuEntry } from '../shared/website.ts'
import { adminPath, allowedAdminCookies, allowedAdminRequest, uploadLength } from '../server/utils/admin-boundary.ts'

const imageKey = 'b687a9d3-8ae9-4931-955c-d1ee15a37da8'
const origin = 'https://portal.example.test'

test('public website keeps only display fields, ordered visible links and controlled image keys', () => {
  const settings = parsePublicWebsite({ state: 'published', settings: {
    name: 'Test site',
    description: 'Test description',
    banner_title: '<b>Plain text</b>',
    logo_key: imageKey,
    banner_key: 'https://source.example.test/image.png',
    contact_url: 'javascript:alert(1)',
    menu: [
      { label: 'Research', target: '/research', visible: true },
      { label: 'Hidden', target: '/people', visible: false },
      { label: 'Source', target: 'https://source.example.test/', visible: true },
      { label: 'Unsafe', target: '/admin', visible: true },
    ],
    publisherId: 7,
  } })
  assert.equal(settings.banner_title, '<b>Plain text</b>')
  assert.equal(settings.contact_url, '')
  assert.equal(settings.banner_key, '')
  assert.equal(mediaPath(settings.logo_key), `/api/v1/public/media/${imageKey}`)
  assert.deepEqual(settings.menu.map(entry => entry.label), ['Research', 'Source'])
  assert.equal('publisherId' in settings, false)
  assert.deepEqual(parsePublicWebsite({ state: 'published', settings: { name: 'Test', menu: [] } }).menu, [])
  assert.equal(parsePublicWebsite({ state: 'published', settings: { name: 'Test' } }).menu, null)
  assert.equal(parsePublicWebsite({ state: 'published', settings: { name: '' } }), null)
  assert.equal(parsePublicWebsite({ state: 'draft', settings: { name: 'Private' } }), null)
})

test('menu rejects private routes, ambiguous links and external credentials', () => {
  for (const target of ['//elsewhere.test', '/admin', '/news?draft=1', '/api/v1/public/news', 'https://name@example.test', 'https://example.test/a\u0000b']) {
    assert.equal(safeMenuEntry({ label: 'Invalid', target, visible: true }), undefined)
  }
  assert.equal(mediaPath(`${imageKey}?download=true`), undefined)
  assert.equal(mediaPath('../admin'), undefined)
})

test('proxy restricts binary uploads and downloads to fixed routes and size', () => {
  assert.ok(adminPath('website', 'PATCH'))
  assert.ok(adminPath('website/publish', 'POST'))
  assert.ok(adminPath('media/3/file', 'GET'))
  assert.equal(adminPath('media/3/file', 'POST'), undefined)
  assert.equal(adminPath('media/3/signed', 'GET'), undefined)
  assert.equal(uploadLength('2097152'), 2097152)
  for (const length of [undefined, '', '0', '2097153', '100,100', '1e2']) assert.equal(uploadLength(length), undefined)

  const headers = new Headers({ origin, 'content-type': 'image/png', 'x-csrf-token': 'a'.repeat(43) })
  assert.equal(allowedAdminRequest(origin, 'POST', headers, true), true)
  assert.equal(allowedAdminRequest(origin, 'POST', headers), false)
  headers.set('content-type', 'image/svg+xml')
  assert.equal(allowedAdminRequest(origin, 'POST', headers, true), false)
  headers.set('content-type', 'application/pdf')
  headers.delete('x-csrf-token')
  assert.equal(allowedAdminRequest(origin, 'POST', headers, true), false)
})

test('public templates use text binding and controlled asset paths', () => {
  for (const path of ['../app/components/SiteNavigation.vue', '../app/pages/index.vue', '../app/components/PublicSection.vue']) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /\bv-html\b|\.innerHTML\b/)
  }
  const app = readFileSync(new URL('../../backend/config/application.rb', import.meta.url), 'utf8')
  assert.match(app, /active_storage\.draw_routes = false/)
})

test('safe upload hints do not widen binary downloads and cookie forwarding stays session-only', () => {
  assert.equal(mediaUploadType('', 'camera.JPEG'), 'image/jpeg')
  assert.equal(mediaUploadType('application/octet-stream', 'camera.webp'), 'image/webp')
  assert.equal(mediaUploadType('image/svg+xml', 'camera.png'), undefined)
  assert.equal(mediaUploadType('', 'camera.png.svg'), undefined)

  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])
  assert.equal(matchesMediaSignature(png, 'image/png'), true)
  assert.equal(matchesMediaSignature(png, 'application/pdf'), false)
  assert.equal(matchesMediaSignature(new TextEncoder().encode('<html>'), 'image/png'), false)

  const cookie = `__Host-cms-session=${'a'.repeat(43)}; Path=/; Secure; HttpOnly; SameSite=Lax`
  assert.equal(allowedAdminCookies('/api/v1/admin/session', [cookie]), true)
  assert.equal(allowedAdminCookies('/api/v1/admin/session', [cookie, cookie]), false)
  assert.equal(allowedAdminCookies('/api/v1/admin/media', [cookie]), false)
  assert.equal(allowedAdminCookies('/api/v1/admin/media', []), true)
})
