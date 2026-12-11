import type { Collection, ListResult, PostResult } from '#shared/public-content'
import { isSlug } from '#shared/site-routes'

export function usePublishedList(collection?: Collection) {
  return useAsyncData<ListResult>(`public-list-${collection ?? 'static'}`, async () => {
    if (!collection) return { state: 'empty', records: [] }
    try {
      return await $fetch<ListResult>(`/api/v1/public/${collection}`, { retry: 0 })
    } catch {
      return { state: 'unavailable', records: [] }
    }
  })
}

export function usePublishedPost(slug: string, kind: 'news' | 'pages' = 'news') {
  return useAsyncData<PostResult>(`public-post-${kind}-${slug}`, async () => {
    if (!isSlug(slug)) return { state: 'missing' }
    try {
      const response = await $fetch.raw<PostResult>(`/api/v1/public/${kind}/${slug}`, {
        retry: 0,
        ignoreResponseError: true,
      })
      if (response.status === 404) return { state: 'missing' }
      if (response.status === 200 && response._data?.state === 'ready') return response._data
    } catch {
      // Preserve the page and show the service availability state.
    }
    return { state: 'unavailable' }
  })
}
