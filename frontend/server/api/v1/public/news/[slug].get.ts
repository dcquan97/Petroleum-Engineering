import { cmsNewsRuntime } from '../../../../utils/cms-runtime'
import { loadPublicPost, publishedSource } from '../../../../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const config = cmsNewsRuntime(useRuntimeConfig(event))
  const result = await loadPublicPost(publishedSource(config), getRouterParam(event, 'slug') ?? '')
  if (result.state !== 'ready') setResponseStatus(event, result.state === 'missing' ? 404 : 503)
  return result
})
