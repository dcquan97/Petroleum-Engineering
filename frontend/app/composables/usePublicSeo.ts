import { canonicalUrl, siteSeo } from '#shared/site-seo'

type PageMetadata = { title: string, description: string, path: string, noindex?: boolean }

export function usePublicSeo(page: () => PageMetadata) {
  const config = useRuntimeConfig().public
  const seo = siteSeo(config.siteOrigin, config.allowIndexing, config.indexingBlocked)
  const canonical = () => page().noindex ? undefined : canonicalUrl(seo.origin, page().path)

  useSeoMeta({
    title: () => page().title,
    description: () => page().description,
    ogTitle: () => page().title,
    ogDescription: () => page().description,
    ogUrl: canonical,
    robots: () => seo.indexable && !page().noindex ? 'index, follow' : 'noindex, nofollow',
  })
  useHead(() => {
    const href = canonical()
    return { link: href ? [{ rel: 'canonical', href }] : [] }
  })
}
