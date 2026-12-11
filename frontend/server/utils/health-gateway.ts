import { healthPaths, isHealthyResponse } from '../../shared/health.ts'
import type { HealthCheck, HealthResponse } from '../../shared/health.ts'

import { readJson, upstreamOrigin } from './api-upstream.ts'

export async function probeHealth(
  origin: string,
  check: HealthCheck,
  options: { allowInsecureHttp?: boolean, fetcher?: typeof fetch } = {},
): Promise<HealthResponse> {
  const { allowInsecureHttp = false, fetcher = fetch } = options

  try {
    const url = new URL(healthPaths[check], upstreamOrigin(origin, allowInsecureHttp))
    const response = await fetcher(url, {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    })
    if (response.status === 200 && isHealthyResponse(await readJson(response, 4096))) {
      return { status: 'ok' }
    }
    if (!response.bodyUsed) void response.body?.cancel().catch(() => {})
  } catch {
    // Report availability without including upstream details in the response.
  }

  return { status: 'unavailable' }
}
