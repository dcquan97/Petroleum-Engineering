import type { ItemList } from '#shared/admin'
import { filterContent } from '#shared/parity-data'
import { cmsRuntime } from '../../../utils/cms-runtime'
import { isMediaType, matchesMediaSignature, mediaLimit } from '#shared/website'
import { siteSeo } from '#shared/site-seo'
import { adminCookieHeader, adminPath, allowedAdminCookies, allowedAdminRequest, uploadLength } from '../../../utils/admin-boundary'
import { readBytes, readJson, upstreamOptions, upstreamOrigin } from '../../../utils/api-upstream'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const config = cmsRuntime(useRuntimeConfig(event))
  const origin = siteSeo(config.adminOrigin, false).origin
  const upstream = upstreamOptions(config).origin
  if (!upstream || String(config.adminEnabled) !== 'true' || String(config.adminPreviewBlocked) === 'true' || !origin) {
    throw createError({ statusCode: 503, statusMessage: 'Administration unavailable' })
  }

  const method = event.method.toUpperCase()
  const path = adminPath(getRouterParam(event, 'path') ?? '', method)
  if (!path) throw createError({ statusCode: 404 })
  const headers = new Headers()
  for (const name of ['origin', 'sec-fetch-site', 'content-type', 'x-csrf-token']) {
    const value = getRequestHeader(event, name)
    if (value) headers.set(name, value)
  }
  const upload = method === 'POST' && path === '/api/v1/admin/media'
  const download = method === 'GET' && path.endsWith('/file')
  if (!allowedAdminRequest(origin, method, headers, upload)) throw createError({ statusCode: 403 })

  const cookies = adminCookieHeader(name => getCookie(event, name))
  if (cookies) headers.set('cookie', cookies)
  headers.set('accept', download ? 'image/png, application/pdf' : 'application/json')
  let expectedBytes: number | undefined
  if (upload) {
    const encoding = getRequestHeader(event, 'content-encoding')
    if ((encoding && encoding.toLowerCase() !== 'identity') || getRequestHeader(event, 'transfer-encoding')) {
      throw createError({ statusCode: 400 })
    }
    if (!cookies.includes('__Host-cms-session=') || getCookie(event, '__Host-cms-csrf') !== headers.get('x-csrf-token')) {
      throw createError({ statusCode: 403 })
    }
    const length = getRequestHeader(event, 'content-length')
    expectedBytes = uploadLength(length)
    if (!expectedBytes) throw createError({ statusCode: Number(length) > mediaLimit ? 413 : 400 })
    const label = getRequestHeader(event, 'x-media-label')
    if (!label || label.length > 1200 || !/^[A-Za-z0-9%_.!~*'()-]+$/.test(label)) throw createError({ statusCode: 400 })
    headers.set('x-media-label', label)
  }

  let body: string | Uint8Array<ArrayBuffer> | undefined
  if (method !== 'GET') {
    const maximum = upload ? mediaLimit : 150_000
    if (Number(getRequestHeader(event, 'content-length')) > maximum) throw createError({ statusCode: 413 })
    const raw = await readRawBody(event, false)
    if (!raw?.byteLength || raw.byteLength > maximum) throw createError({ statusCode: raw?.byteLength ? 413 : 400 })
    if (upload && raw.byteLength !== expectedBytes) throw createError({ statusCode: 400 })
    body = upload ? new Uint8Array(raw) : raw.toString('utf8')
  }

  const filter = getRequestHeader(event, 'x-cms-filter')
  if (filter && filter.length > 2400) throw createError({ statusCode: 400 })
  try {
    const url = new URL(path, upstreamOrigin(upstream, false))
    if (method === 'GET' && path === '/api/v1/admin/content') {
      const { offset, scope } = getQuery(event)
      if (typeof offset === 'string' && /^\d{1,8}$/.test(offset)) url.searchParams.set('offset', offset)
      if (scope === 'general' || scope === 'academic') url.searchParams.set('scope', scope)
    }
    const response = await fetch(url, { method, headers, body, redirect: 'error', signal: AbortSignal.timeout(upload ? 12_000 : 6000) })
    if (![200, 201, 400, 401, 403, 404, 409, 413, 422, 429].includes(response.status)) {
      void response.body?.cancel().catch(() => {})
      throw new Error('Unexpected upstream status')
    }

    if (download && response.status === 200) {
      const type = response.headers.get('content-type')?.split(';')[0]
      if (!isMediaType(type) || response.headers.has('set-cookie')) throw new Error('Unexpected upstream download')
      const bytes = await readBytes(response, mediaLimit)
      if (!matchesMediaSignature(bytes, type)) throw new Error('Unexpected upstream file signature')
      setResponseHeader(event, 'content-type', type)
      setResponseHeader(event, 'content-disposition', type === 'image/png' ? 'attachment; filename=image.png' : 'attachment; filename=document.pdf')
      setResponseHeader(event, 'x-content-type-options', 'nosniff')
      setResponseHeader(event, 'content-security-policy', "sandbox; default-src 'none'")
      return send(event, Buffer.from(bytes))
    }
    const result = await readJson(response, 5 * 1024 * 1024)
    const setCookies = response.headers.getSetCookie()
    if (!allowedAdminCookies(path, setCookies)) throw new Error('Unexpected upstream cookie')
    for (const cookie of setCookies) appendResponseHeader(event, 'set-cookie', cookie)
    const retryAfter = response.headers.get('retry-after')
    if (response.status === 429 && retryAfter && /^\d{1,3}$/.test(retryAfter)) setResponseHeader(event, 'retry-after', Number(retryAfter))
    setResponseStatus(event, response.status)
    // Keep private search terms out of URLs and Rails logs. One authorized
    // upstream page per request, even when this batch has no matches.
    if (response.status === 200 && method === 'GET' && path === '/api/v1/admin/content' && filter) {
      const params = new URLSearchParams(filter)
      const page = result as ItemList
      return {
        items: filterContent(page.items, params.get('q') ?? '', params.get('status') ?? '', params.get('kind') ?? ''),
        hasMore: page.hasMore,
      }
    }
    return result
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Administration unavailable' })
  }
})
