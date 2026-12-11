import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adminCookieHeader, adminPath, allowedAdminRequest, allowedSetCookie } from '../server/utils/admin-boundary.ts'
import { canPublish, isSessionResponse } from '../shared/admin.ts'

test('proxy accepts only the CMS method and path pairs', () => {
  assert.equal(adminPath('session', 'POST'), '/api/v1/admin/session')
  assert.equal(adminPath('content/12', 'PATCH'), '/api/v1/admin/content/12')
  assert.equal(adminPath('content/12/revisions/4/restore', 'POST'), '/api/v1/admin/content/12/revisions/4/restore')
  for (const route of ['__proto__', 'content/0', 'content/12?role=admin', 'content/../session', 'users', 'content/12/publish']) {
    assert.equal(adminPath(route, 'GET'), undefined)
  }
  assert.equal(adminPath('content/12/revisions', 'POST'), undefined)
  for (const action of ['submit_review', 'approve_review', 'return_review']) {
    assert.equal(adminPath(`content/12/${action}`, 'POST'), `/api/v1/admin/content/12/${action}`)
    assert.equal(adminPath(`content/12/${action}`, 'GET'), undefined)
  }
})

test('proxy rejects unconfigured, cross-origin and missing-CSRF mutations', () => {
  const origin = 'https://portal.example.test'
  const headers = new Headers({ origin, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', 'x-csrf-token': 'a'.repeat(43) })
  assert.equal(allowedAdminRequest(origin, 'POST', headers), true)
  assert.equal(allowedAdminRequest(undefined, 'POST', headers), false)
  assert.equal(allowedAdminRequest(origin, 'POST', new Headers()), false)
  assert.equal(allowedAdminRequest(origin, 'GET', new Headers({ 'sec-fetch-site': 'same-site' })), false)
  headers.set('origin', 'https://other.example.test')
  assert.equal(allowedAdminRequest(origin, 'DELETE', headers), false)
  headers.set('origin', origin)
  headers.delete('x-csrf-token')
  assert.equal(allowedAdminRequest(origin, 'DELETE', headers), false)
})

test('proxy uses only host-only secure cookie names and validated attributes', () => {
  const opaque = 'b'.repeat(43)
  const valid = `__Host-cms-session=${opaque}; Path=/; Secure; HttpOnly; SameSite=Lax`
  assert.equal(allowedSetCookie(valid), true)
  assert.equal(allowedSetCookie('__Host-cms-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'), true)
  for (const cookie of [
    `${valid}; Domain=example.test`, `${valid}; SameSite=None`,
    '__Host-cms-session=; Path=/; Secure; HttpOnly; SameSite=Lax', valid.replace('HttpOnly;', ''),
    valid.replace('Path=/', 'Path=/admin'), valid.replace(opaque, `${opaque}=extra`),
    valid.replace('__Host-cms-session', 'other'),
  ]) assert.equal(allowedSetCookie(cookie), false)
  assert.equal(adminCookieHeader(name => name === '__Host-cms-session' ? opaque : 'invalid; junk=1'), `__Host-cms-session=${opaque}`)
})

test('client UI shows publication controls only for publisher and site administrator', () => {
  assert.equal(canPublish('site_admin'), true)
  assert.equal(canPublish('publisher'), true)
  assert.equal(canPublish('editor'), false)
  assert.equal(canPublish(undefined), false)
})

test('malformed or unrecognized session identities fail closed', () => {
  const csrfToken = 'c'.repeat(43)
  assert.equal(isSessionResponse({ status: 'ok' }), false)
  assert.equal(isSessionResponse({ identity: { role: 'owner', site: { slug: 'site', name: 'Site' } }, csrfToken }), false)
  assert.equal(isSessionResponse({ identity: null, csrfToken: 'invalid' }), false)
  assert.equal(isSessionResponse({ identity: null, csrfToken }), true)
  assert.equal(isSessionResponse({ identity: { role: 'editor', site: { slug: 'site', name: 'Site' } }, csrfToken }), true)
})
