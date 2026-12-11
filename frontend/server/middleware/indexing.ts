import { cmsRuntime } from '../utils/cms-runtime'
import { siteSeo } from '#shared/site-seo'

export default defineEventHandler((event) => {
  const { siteOrigin, allowIndexing, indexingBlocked } = cmsRuntime(useRuntimeConfig(event)).public
  if (!siteSeo(siteOrigin, allowIndexing, indexingBlocked).indexable) {
    setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  }
})
