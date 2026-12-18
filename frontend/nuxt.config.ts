import { isAdminPage } from './shared/preview.ts'
import { resolveCmsBuild } from './shared/staging.ts'

const cmsBuild = resolveCmsBuild(process.env)
const frontendPreview = cmsBuild.mode === 'preview'
const singleSiteLogin = process.env.CMS_SELFHOST_STAGING === 'true'
  && cmsBuild.mode === 'staging'
  && cmsBuild.siteOrigin === 'https://petroleum-staging.xtremepc.vn'
const adminHeaders = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' }
const adminPageRules = frontendPreview
  ? { headers: adminHeaders, redirect: { to: '/', statusCode: 302 as const } }
  : { headers: adminHeaders }

export default defineNuxtConfig({
  compatibilityDate: '2025-11-18',
  modules: ['@nuxt/ui', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  ui: { fonts: false, colorMode: false },
  app: {
    head: { htmlAttrs: { lang: 'en' }, titleTemplate: '%s | Petroleum Engineering' },
  },
  hooks: {
    'pages:extend'(pages) {
      if (frontendPreview) {
        const publicPages = pages.filter(page => !isAdminPage(page.path))
        pages.splice(0, pages.length, ...publicPages)
      }
    },
  },
  nitro: {
    virtual: { '#cms-build-policy': `export default ${JSON.stringify(cmsBuild)}` },
  },
  runtimeConfig: {
    frontendPreview,
    adminFixedSite: singleSiteLogin ? 'petroleum-staging' : '',
    stagingEnabled: false,
    apiUpstream: '',
    adminEnabled: false,
    adminPreviewBlocked: frontendPreview,
    adminOrigin: '',
    publicContentEnabled: false,
    public: { adminSingleSite: singleSiteLogin, siteOrigin: cmsBuild.mode === 'staging' ? cmsBuild.siteOrigin : '', allowIndexing: false, indexingBlocked: cmsBuild.mode !== 'standard' },
    // Set only for the private Compose network or local development.
    apiAllowInsecureHttp: false,
  },
  routeRules: {
    '/admin': adminPageRules,
    '/admin/**': adminPageRules,
    '/status': { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
    '/api/v1/admin/**': { headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' } },
    '/api/v1/**': { headers: { 'cache-control': 'no-store' } },
  },
})
