import { cmsRuntime } from '../../../../utils/cms-runtime'
import { loadPublicPost, publishedSource } from '../../../../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const config = cmsRuntime(useRuntimeConfig(event))
  const result = await loadPublicPost(publishedSource(config), getRouterParam(event, 'slug') ?? '', 'pages')
  if (result.state !== 'ready') setResponseStatus(event, result.state === 'missing' ? 404 : 503)
  return result
})
