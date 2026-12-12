import assert from 'node:assert/strict'
import { test } from 'node:test'
import { browserTestEnvironment, browserTestOrigin } from '../scripts/browser-test-env.ts'

const origin = 'https://cms.runner.test:8443'

test('browser targets must be canonical HTTPS origins in the test namespace', () => {
  assert.equal(browserTestOrigin(origin), origin)
  assert.equal(browserTestOrigin(`${origin}/`), origin)
  for (const rejected of [
    undefined, 'http://cms.runner.test', 'https://cms.example.org',
    'https://cms.runner.test:0', 'https://name@cms.runner.test',
    `${origin}/admin`, `${origin}/?danger=1`, `${origin}/#`, 'https://127.0.0.1',
  ]) assert.throws(() => browserTestOrigin(rejected), /canonical HTTPS origin/)
})

test('read profile disables mutation and omits fixture variables', () => {
  const read = browserTestEnvironment({ CMS_E2E_ORIGIN: origin, CMS_E2E_WRITE: 'true', CMS_E2E_PASSWORD: 'synthetic' }, false)
  assert.equal(read.CMS_E2E_WRITE, 'false')
  assert.equal('CMS_E2E_PASSWORD' in read, false)
})

test('write profile requires explicit opt-in and all roles for the same disposable site', () => {
  const env = {
    CMS_E2E_ORIGIN: origin, CMS_E2E_WRITE: 'true', CMS_E2E_SITE: 'fixture', CMS_E2E_WEBSITE_SITE: 'fixture',
    CMS_E2E_EMAIL: 'fixture', CMS_E2E_PASSWORD: 'fixture',
    CMS_E2E_EDITOR_EMAIL: 'fixture', CMS_E2E_EDITOR_PASSWORD: 'fixture',
    CMS_E2E_SITE_ADMIN_EMAIL: 'fixture', CMS_E2E_SITE_ADMIN_PASSWORD: 'fixture',
  }
  assert.equal(browserTestEnvironment(env, true).CMS_E2E_WRITE, 'true')
  assert.throws(() => browserTestEnvironment({ ...env, CMS_E2E_WRITE: 'false' }, true), /opt into/)
  assert.throws(() => browserTestEnvironment({ ...env, CMS_E2E_EDITOR_EMAIL: '' }, true), /all fixture roles/)
  assert.throws(() => browserTestEnvironment({ ...env, CMS_E2E_WEBSITE_SITE: 'other' }, true), /same disposable site/)
})
