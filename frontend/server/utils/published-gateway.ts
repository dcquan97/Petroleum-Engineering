import { collectionAcademicKinds } from '../../shared/academic.ts'
import { parsePublishedList, parsePublishedPost } from '../../shared/public-content.ts'
import type { Collection, ListResult, PostResult } from '../../shared/public-content.ts'
import { newsCoverPath } from '../../shared/website.ts'
import { isSlug } from '../../lib/site-routes.ts'
import { readJson, upstreamOptions, upstreamOrigin } from './api-upstream.ts'

type PublicUpstream = {
  enabled: boolean
  origin: string
  allowInsecureHttp?: boolean
  fetcher?: typeof fetch
}

export function publishedSource(config: Parameters<typeof upstreamOptions>[0] & { publicContentEnabled: unknown }): PublicUpstream {
  const options = upstreamOptions(config)
  return { ...options, enabled: Boolean(options.origin.trim()) && String(config.publicContentEnabled) === 'true' }
}

async function fetchPublished(config: PublicUpstream, path: string): Promise<Response> {
  const url = new URL(path, upstreamOrigin(config.origin, config.allowInsecureHttp === true))
  return (config.fetcher ?? fetch)(url, {
    headers: { accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  })
}

export async function loadPublicList(config: PublicUpstream, collection: Collection): Promise<ListResult> {
  if (!config.enabled) return { state: 'empty', records: [] }
  try {
    const response = await fetchPublished(config, `/api/v1/public/${collection}`)
    if (response.status === 200) {
      const records = parsePublishedList(await readJson(response, 512 * 1024), collectionAcademicKinds(collection))
      if (records) return { state: records.length ? 'ready' : 'empty', records }
    } else {
      void response.body?.cancel().catch(() => {})
    }
  } catch {
    // The public page can keep rendering when its content source is unavailable.
  }
  return { state: 'unavailable', records: [] }
}

export async function loadPublicPost(config: PublicUpstream, slug: string, kind: 'news' | 'pages' = 'news'): Promise<PostResult> {
  if (!config.enabled || !isSlug(slug)) return { state: 'missing' }
  try {
    const response = await fetchPublished(config, `/api/v1/public/${kind}/${slug}`)
    if (response.status === 200) {
      const record = parsePublishedPost(await readJson(response, (kind === 'news' ? 192 : 128) * 1024), slug, kind === 'pages')
      return record ? { state: 'ready', record } : { state: 'missing' }
    }
    void response.body?.cancel().catch(() => {})
    if (response.status === 404) return { state: 'missing' }
  } catch {
    // Preserve the distinction between a missing post and an unavailable service.
  }
  return { state: 'unavailable' }
}


// Only a current validated News snapshot with this exact cover can grant
// initial access. The media service still has to authorize the binary.
export async function publicNewsReferencesCover(config: PublicUpstream, slug: string, key: string): Promise<boolean> {
  if (!config.enabled || !newsCoverPath(slug, key)) return false
  const result = await loadPublicPost(config, slug)
  const article = result.state === 'ready' ? result.record.articleDocument : undefined
  return article?.version === 2 && article.cover?.key === key
}
