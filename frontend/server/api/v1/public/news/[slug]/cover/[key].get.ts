import { cmsNewsRuntime } from '../../../../../../utils/cms-runtime'
import { publicNewsReferencesCover, publishedSource } from '../../../../../../utils/published-gateway'
import { sendPublishedPng } from '../../../../../../utils/published-png'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const key = getRouterParam(event, 'key') ?? ''
  const source = publishedSource(cmsNewsRuntime(useRuntimeConfig(event)))
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!await publicNewsReferencesCover(source, slug, key)) throw createError({ statusCode: 404 })

  // The upstream public media endpoint independently checks the selected
  // public site, publication status and the asset type.
  return sendPublishedPng(event, source, key)
})
