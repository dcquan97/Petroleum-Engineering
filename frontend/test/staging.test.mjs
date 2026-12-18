import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCmsBuildPolicy, applyCmsNewsPolicy, resolveCmsBuild } from '../shared/staging.ts'
import { upstreamOptions } from '../server/utils/api-upstream.ts'
import { publishedSource } from '../server/utils/published-gateway.ts'
import { siteSeo } from '../shared/site-seo.ts'

const siteOrigin = 'https://cms.example.test'
const apiOrigin = 'https://rails.example.test'
const buildEnv = {
  BRANCH: 'staging/netlify-cms-v1',
  CONTEXT: 'branch-deploy',
  CMS_STAGING_CANDIDATE: 'true',
  CMS_STAGING_OPT_IN: 'true',
  CMS_STAGING_SITE_ORIGIN: siteOrigin,
  CMS_STAGING_API_ORIGIN: apiOrigin,
}

const runtime = {
  stagingEnabled: true,
  frontendPreview: false,
  adminPreviewBlocked: false,
  adminEnabled: true,
  adminOrigin: siteOrigin,
  apiUpstream: apiOrigin,
  apiAllowInsecureHttp: false,
  publicContentEnabled: true,
  public: { siteOrigin, allowIndexing: false, indexingBlocked: false },
}

test('integration is bound to the exact staging branch, opt-in and deploy context', () => {
  assert.deepEqual(resolveCmsBuild(buildEnv), { mode: 'staging', siteOrigin, apiOrigin })
  assert.equal(resolveCmsBuild({ ...buildEnv, CONTEXT: 'production' }).mode, 'staging')
  for (const overrides of [
    { BRANCH: 'preview/netlify-v1' }, { BRANCH: 'main' }, { BRANCH: 'staging/netlify-cms-v1-other' },
    { BRANCH: undefined }, { CONTEXT: 'deploy-preview' }, { CONTEXT: undefined },
    { CMS_STAGING_CANDIDATE: undefined }, { CMS_STAGING_OPT_IN: undefined },
    { CMS_STAGING_OPT_IN: 'yes' }, { CMS_FRONTEND_PREVIEW: 'true' },
  ]) assert.deepEqual(resolveCmsBuild({ ...buildEnv, ...overrides }), { mode: 'preview' })

  assert.deepEqual(resolveCmsBuild({ CMS_FRONTEND_PREVIEW: 'true' }), { mode: 'preview' })
  assert.deepEqual(resolveCmsBuild({}), { mode: 'standard' })
})

test('both origins must be distinct canonical HTTPS DNS origins', () => {
  for (const origin of [
    undefined, 'http://rails.example.test', 'https://rails.example.test/',
    'https://rails.example.test:443', 'https://rails.example.test:0',
    'https://rails.example.test/?q=1', 'https://rails.example.test/#part',
    'https://rails.example.test/base', 'https://127.0.0.1', 'https://[::1]',
    'https://user@rails.example.test', 'https://RAILS.example.test',
  ]) {
    assert.equal(resolveCmsBuild({ ...buildEnv, CMS_STAGING_API_ORIGIN: origin }).mode, 'preview')
    assert.equal(resolveCmsBuild({ ...buildEnv, CMS_STAGING_SITE_ORIGIN: origin }).mode, 'preview')
  }
  assert.equal(resolveCmsBuild({ ...buildEnv, CMS_STAGING_API_ORIGIN: siteOrigin }).mode, 'preview')
})

test('preview and misconfigured staging runtime stay closed despite feature flags', () => {
  const build = resolveCmsBuild(buildEnv)
  const closed = [
    applyCmsBuildPolicy({ mode: 'preview' }, runtime),
    applyCmsBuildPolicy({ mode: 'standard' }, runtime),
    ...[
      { stagingEnabled: false }, { frontendPreview: true }, { adminPreviewBlocked: true },
      { adminOrigin: 'https://elsewhere.example.test' }, { apiUpstream: 'http://backend:3000' },
      { apiUpstream: 'https://elsewhere.example.test' }, { apiAllowInsecureHttp: true },
      { public: { ...runtime.public, allowIndexing: true } },
      { public: { ...runtime.public, siteOrigin: '' } },
    ].map(changes => applyCmsBuildPolicy(build, { ...runtime, ...changes })),
  ]
  for (const config of closed) {
    assert.equal(config.adminEnabled, false)
    assert.equal(publishedSource(config).enabled, false)
    assert.deepEqual(upstreamOptions(config), { origin: '', allowInsecureHttp: false })
    assert.equal(config.public.indexingBlocked, true)
  }
})

test('armed staging uses HTTPS only, independent feature flags and mandatory noindex', () => {
  const build = resolveCmsBuild(buildEnv)
  const active = applyCmsBuildPolicy(build, runtime)
  assert.equal(active.adminEnabled, true)
  assert.equal(active.adminOrigin, siteOrigin)
  assert.equal(publishedSource(active).enabled, true)
  assert.deepEqual(upstreamOptions(active), { origin: apiOrigin, allowInsecureHttp: false })
  assert.equal(siteSeo(active.public.siteOrigin, true, active.public.indexingBlocked).indexable, false)

  const disabled = applyCmsBuildPolicy(build, { ...runtime, adminEnabled: 'false', publicContentEnabled: false })
  assert.equal(disabled.adminEnabled, false)
  assert.equal(publishedSource(disabled).enabled, false)
  const local = { ...runtime, stagingEnabled: false }
  assert.equal(applyCmsBuildPolicy({ mode: 'standard' }, local), local)
})

test('only News is enabled on armed staging when the general CMS flag is off', () => {
  const config = { ...runtime, publicContentEnabled: false }
  const build = resolveCmsBuild(buildEnv)
  assert.equal(publishedSource(applyCmsBuildPolicy(build, config)).enabled, false)
  const news = applyCmsNewsPolicy(build, config)
  assert.equal(publishedSource(news).enabled, true)
  assert.equal(news.adminEnabled, true)
  assert.equal(news.public.indexingBlocked, true)
  assert.equal(config.publicContentEnabled, false)
  assert.equal(applyCmsNewsPolicy(build, { ...config, adminEnabled: false }).adminEnabled, false)

  for (const changes of [
    { BRANCH: 'main' }, { BRANCH: 'staging/netlify-cms-v1-other' }, { CONTEXT: 'deploy-preview' },
    { CMS_FRONTEND_PREVIEW: 'true' }, { CMS_STAGING_OPT_IN: undefined },
    { CMS_STAGING_SITE_ORIGIN: 'http://cms.example.test' }, { CMS_STAGING_API_ORIGIN: siteOrigin },
  ]) assert.equal(publishedSource(applyCmsNewsPolicy(resolveCmsBuild({ ...buildEnv, ...changes }), config)).enabled, false)

  for (const changes of [
    { stagingEnabled: false }, { frontendPreview: true }, { adminPreviewBlocked: true },
    { adminOrigin: apiOrigin }, { apiUpstream: siteOrigin }, { apiAllowInsecureHttp: true },
    { public: { ...config.public, siteOrigin: '' } }, { public: { ...config.public, allowIndexing: true } },
  ]) assert.equal(publishedSource(applyCmsNewsPolicy(build, { ...config, ...changes })).enabled, false)

  const standard = { ...config, stagingEnabled: false }
  assert.equal(applyCmsNewsPolicy({ mode: 'standard' }, standard), standard)
})

test('self-hosted release is explicitly opted in and pinned to only the Petroleum staging origins', () => {
  const enable = { CMS_SELFHOST_STAGING: 'true' }
  const stage = {
    mode: 'staging',
    siteOrigin: 'https://petroleum-staging.xtremepc.vn',
    apiOrigin: 'https://petroleum-api-staging.xtremepc.vn',
  }
  const build = resolveCmsBuild(enable)
  assert.deepEqual(build, stage)
  for (const changes of [
    { CMS_SELFHOST_STAGING: 'false' }, { NETLIFY: 'true' }, { BRANCH: 'main' },
    { CONTEXT: 'production' }, { CMS_STAGING_CANDIDATE: 'true' }, { CMS_STAGING_OPT_IN: 'true' },
    { CMS_STAGING_SITE_ORIGIN: stage.siteOrigin }, { CMS_STAGING_API_ORIGIN: stage.apiOrigin },
    { CMS_FRONTEND_PREVIEW: 'true' },
  ]) assert.deepEqual(resolveCmsBuild({ ...enable, ...changes }), { mode: 'preview' })

  const config = { ...runtime, adminOrigin: stage.siteOrigin, apiUpstream: stage.apiOrigin,
    public: { ...runtime.public, siteOrigin: stage.siteOrigin } }
  assert.equal(applyCmsBuildPolicy(build, config).adminEnabled, true)
  assert.equal(applyCmsBuildPolicy(build, config).public.indexingBlocked, true)
  assert.equal(applyCmsBuildPolicy(build, { ...config, adminEnabled: false }).adminEnabled, false)
  for (const origin of ['https://petroleum-engineering.netlify.app', stage.siteOrigin + '/',
    'https://sub.petroleum-staging.xtremepc.vn', 'http://petroleum-staging.xtremepc.vn', ''])
    assert.equal(applyCmsBuildPolicy(build, { ...config, adminOrigin: origin }).adminEnabled, false)
})
