import { safeHttpsUrl } from '../lib/safe-url.ts'
import { postPath, publicPaths } from '../lib/site-routes.ts'

export function siteSeo(origin: unknown, allowIndexing: unknown, indexingBlocked: unknown = false) {
  const url = safeHttpsUrl(origin)
  const validOrigin = url?.pathname === '/' && !url.search && !url.hash ? url.origin : undefined
  const indexable = Boolean(validOrigin) && String(allowIndexing) === 'true' && String(indexingBlocked) !== 'true'
  return { origin: validOrigin, indexable }
}

export function canonicalUrl(origin: string | undefined, path: string): string | undefined {
  const site = siteSeo(origin, false).origin
  if (!site || !/^\/(?:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)?$/.test(path)) return
  return new URL(path, site).href
}

export function sitemapXml(origin: string, postSlugs: string[] = []): string {
  const postPaths = postSlugs.flatMap(slug => {
    const path = postPath(slug)
    return path ? [path] : []
  })
  const locations = [...new Set([...Object.values(publicPaths), ...postPaths])]
    .map(path => canonicalUrl(origin, path))
    .filter(Boolean)
    .map(url => `<url><loc>${url}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.join('')}</urlset>`
}
