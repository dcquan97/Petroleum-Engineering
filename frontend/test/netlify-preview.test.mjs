import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAdminPage, isFrontendPreviewBuild } from '../shared/preview.ts'
import { upstreamOptions } from '../server/utils/api-upstream.ts'
import { loadPublicList, loadPublicPost, publishedSource } from '../server/utils/published-gateway.ts'
import { probeHealth } from '../server/utils/health-gateway.ts'

test('preview builds include explicit Netlify previews and exclude admin pages', () => {
  assert.equal(isFrontendPreviewBuild({ CMS_FRONTEND_PREVIEW: 'true', CONTEXT: 'production' }), true)
  assert.equal(isFrontendPreviewBuild({ BRANCH: 'preview/netlify-v1' }), true)
  assert.equal(isFrontendPreviewBuild({ CONTEXT: 'deploy-preview' }), true)
  assert.equal(isFrontendPreviewBuild({ CONTEXT: 'branch-deploy' }), true)
  assert.equal(isFrontendPreviewBuild({ CONTEXT: 'production' }), false)
  assert.equal(isAdminPage('/admin'), true)
  assert.equal(isAdminPage('/admin/login'), true)
  assert.equal(isAdminPage('/administration'), false)
})

test('preview ignores a configured upstream and keeps public page fallbacks offline', async () => {
  const config = {
    frontendPreview: true,
    apiUpstream: 'https://unused.example.test',
    apiAllowInsecureHttp: true,
    publicContentEnabled: true,
  }
  let calls = 0
  const fetcher = async () => { calls++; throw new Error('Unexpected upstream call') }
  const source = { ...publishedSource(config), fetcher }
  assert.deepEqual(await loadPublicList(source, 'people'), { state: 'empty', records: [] })
  assert.deepEqual(await loadPublicPost(source, 'about', 'pages'), { state: 'missing' })
  const health = upstreamOptions(config)
  assert.deepEqual(await probeHealth(health.origin, 'ready', { ...health, fetcher }), { status: 'unavailable' })
  assert.equal(calls, 0)
  assert.equal(publishedSource({ ...config, frontendPreview: false, apiUpstream: '' }).enabled, false)
  assert.equal(publishedSource({ ...config, frontendPreview: false }).enabled, true)
})
