import { cmsRuntime } from '../utils/cms-runtime'
import { siteSeo, sitemapXml } from '#shared/site-seo'
import { loadPublicList, publishedSource } from '../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const config = cmsRuntime(useRuntimeConfig(event))
  const seo = siteSeo(config.public.siteOrigin, config.public.allowIndexing, config.public.indexingBlocked)
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!seo.indexable || !seo.origin) throw createError({ statusCode: 404 })

  const news = await loadPublicList(publishedSource(config), 'news')
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return sitemapXml(seo.origin, news.records.map(record => record.slug))
})
