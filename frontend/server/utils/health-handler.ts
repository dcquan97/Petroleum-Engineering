import { cmsRuntime } from './cms-runtime'
import type { HealthCheck } from '#shared/health'
import { upstreamOptions } from './api-upstream'
import { probeHealth } from './health-gateway'

export function healthHandler(check: HealthCheck) {
  return defineEventHandler(async (event) => {
    const options = upstreamOptions(cmsRuntime(useRuntimeConfig(event)))
    const response = await probeHealth(options.origin, check, options)

    setResponseHeader(event, 'cache-control', 'no-store')
    setResponseStatus(event, response.status === 'ok' ? 200 : 503)
    return response
  })
}
