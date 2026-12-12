import { collectionAcademicKinds } from '#shared/academic'
import type { Item } from '#shared/admin'
import { parsePublishedList, parsePublishedPost } from '#shared/public-content'
import type { ListResult } from '#shared/public-content'
import type { PublicPage } from '#shared/site-routes'
import { parsePublicWebsite } from '#shared/website'
import { sections } from '~/utils/public-copy'

export type FixedPageResponse = {
  item: Item | null
  archived: boolean
  published: unknown
  website: unknown
  collection: unknown
}

export function pagePreview(slug: PublicPage, response: FixedPageResponse) {
  const collection = slug === 'home' ? undefined : sections[slug].collection
  const records = collection ? parsePublishedList(response.collection, collectionAcademicKinds(collection)) : []
  const listing: ListResult = records ? { state: records.length ? 'ready' : 'empty', records } : { state: 'unavailable', records: [] }
  return {
    page: parsePublishedPost(response.published, slug, true) ?? null,
    website: parsePublicWebsite(response.website),
    listing,
  }
}
