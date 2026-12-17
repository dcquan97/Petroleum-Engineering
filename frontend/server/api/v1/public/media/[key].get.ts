import { cmsRuntime } from '../../../../utils/cms-runtime'
import { publishedSource } from '../../../../utils/published-gateway'
import { sendPublishedPng } from '../../../../utils/published-png'

export default defineEventHandler(event =>
  sendPublishedPng(event, publishedSource(cmsRuntime(useRuntimeConfig(event))), getRouterParam(event, 'key')),
)
