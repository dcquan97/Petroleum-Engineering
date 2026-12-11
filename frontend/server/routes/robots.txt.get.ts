import { siteSeo } from '#shared/site-seo'

export default defineEventHandler((event) => {
  const { siteOrigin, allowIndexing, indexingBlocked } = useRuntimeConfig(event).public
  const seo = siteSeo(siteOrigin, allowIndexing, indexingBlocked)
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'no-store')
  const sitemap = seo.indexable ? `Sitemap: ${seo.origin}/sitemap.xml\n` : ''
  return `User-agent: *\nDisallow:\n${sitemap}`
})
