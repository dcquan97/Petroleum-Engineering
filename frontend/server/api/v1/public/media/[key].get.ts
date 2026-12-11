import { cmsRuntime } from '../../../../utils/cms-runtime'
import { matchesMediaSignature, mediaLimit, mediaPath } from '#shared/website'
import { readBytes, upstreamOrigin } from '../../../../utils/api-upstream'
import { publishedSource } from '../../../../utils/published-gateway'

export default defineEventHandler(async (event) => {
  const source = publishedSource(cmsRuntime(useRuntimeConfig(event)))
  const path = mediaPath(getRouterParam(event, 'key'))
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!source.enabled || !path) throw createError({ statusCode: 404 })

  let bytes: Uint8Array<ArrayBuffer>
  try {
    const origin = upstreamOrigin(source.origin, source.allowInsecureHttp === true)
    const response = await fetch(new URL(path, origin), {
      headers: { accept: 'image/png' }, redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'image/png') {
      void response.body?.cancel().catch(() => {})
      throw new Error('Image unavailable')
    }
    bytes = await readBytes(response, mediaLimit)
    if (!matchesMediaSignature(bytes, 'image/png')) throw new Error('Unexpected upstream image signature')
  } catch {
    throw createError({ statusCode: 404 })
  }
  setResponseHeader(event, 'content-type', 'image/png')
  setResponseHeader(event, 'x-content-type-options', 'nosniff')
  setResponseHeader(event, 'content-security-policy', "sandbox; default-src 'none'")
  return send(event, Buffer.from(bytes))
})
