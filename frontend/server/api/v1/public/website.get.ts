import { cmsRuntime } from '../../../utils/cms-runtime'
import { parsePublicWebsite } from '#shared/website'
import { readJson, upstreamOrigin } from '../../../utils/api-upstream'
import { publishedSource } from '../../../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const source = publishedSource(cmsRuntime(useRuntimeConfig(event)))
  if (!source.enabled) return { settings: null }

  try {
    const origin = upstreamOrigin(source.origin, source.allowInsecureHttp === true)
    const response = await fetch(new URL('/api/v1/public/website', origin), {
      headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) {
      void response.body?.cancel().catch(() => {})
      return { settings: null }
    }
    return { settings: parsePublicWebsite(await readJson(response, 128 * 1024)) }
  } catch {
    return { settings: null }
  }
})
