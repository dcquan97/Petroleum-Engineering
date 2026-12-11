import { isAdminPage, isFrontendPreviewBuild } from './shared/preview.ts'

const frontendPreview = isFrontendPreviewBuild(process.env)
const adminHeaders = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' }
const adminPageRules = frontendPreview
  ? { headers: adminHeaders, redirect: { to: '/', statusCode: 302 } }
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
  runtimeConfig: {
    frontendPreview,
    apiUpstream: '',
    adminEnabled: false,
    adminPreviewBlocked: frontendPreview,
    adminOrigin: '',
    publicContentEnabled: false,
    public: { siteOrigin: '', allowIndexing: false, indexingBlocked: frontendPreview },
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
