import { cmsRuntime } from '../../../utils/cms-runtime'
import { collectionAcademicKinds } from '#shared/academic'
import { isCollection } from '#shared/public-content'
import { loadPublicList, publishedSource } from '../../../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const collection = getRouterParam(event, 'collection')
  if (!isCollection(collection)) throw createError({ statusCode: 404 })

  const config = cmsRuntime(useRuntimeConfig(event))
  const source = publishedSource(config)
  const result = await loadPublicList({ ...source, enabled: source.enabled && (collection === 'news' || Boolean(collectionAcademicKinds(collection))) }, collection)
  if (result.state === 'unavailable') setResponseStatus(event, 503)
  return result
})
