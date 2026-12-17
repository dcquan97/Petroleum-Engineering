import { cmsNewsRuntime } from '../../../../utils/cms-runtime'
import { loadPublicList, publishedSource } from '../../../../utils/published-gateway'

// Nitro reserves the static /news subtree for detail. Register its index
// explicitly rather than relying on the sibling /:collection matcher.
export default defineEventHandler(async (event) => {
  const source = publishedSource(cmsNewsRuntime(useRuntimeConfig(event)))
  const result = await loadPublicList(source, 'news')
  if (result.state === 'unavailable') setResponseStatus(event, 503)
  return result
})
