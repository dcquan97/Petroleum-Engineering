import { isPublicPage } from '../../lib/site-routes.ts'
import { isUploadMediaType, mediaLimit } from '../../shared/website.ts'

const cookieNames = ['__Host-cms-session', '__Host-cms-csrf']
const token = /^[A-Za-z0-9_-]{43}$/
const fixedRoutes: Record<string, readonly string[]> = {
  session: ['GET', 'POST', 'DELETE'],
  content: ['GET', 'POST'],
  pages: ['GET'],
  website: ['GET', 'PATCH'],
  'website/publish': ['POST'],
  media: ['GET', 'POST'],
}

export function adminPath(path: string, method: string): string | undefined {
  if (Object.hasOwn(fixedRoutes, path)) {
    return fixedRoutes[path]?.includes(method) ? `/api/v1/admin/${path}` : undefined
  }
  const page = /^pages\/([a-z]+)(\/recover)?$/.exec(path)
  if (page && isPublicPage(page[1])) return method === (page[2] ? 'POST' : 'GET') ? `/api/v1/admin/${path}` : undefined

  const media = /^media\/[1-9]\d{0,17}\/(file|publish|unpublish)$/.exec(path)
  if (media) return method === (media[1] === 'file' ? 'GET' : 'POST') ? `/api/v1/admin/${path}` : undefined

  const record = /^content\/[1-9]\d{0,17}(?:\/(preview|revisions|publish|unpublish|submit_review|approve_review|return_review|revisions\/[1-9]\d{0,17}\/restore))?$/.exec(path)
  if (!record) return
  const action = record[1]
  const methods = !action ? ['GET', 'PATCH', 'DELETE']
    : action === 'preview' || action === 'revisions' ? ['GET'] : ['POST']
  return methods.includes(method) ? `/api/v1/admin/${path}` : undefined
}

export function allowedAdminRequest(origin: string | undefined, method: string, headers: Headers, mediaUpload = false) {
  if (!origin || (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin')) return false
  if (headers.has('origin') && headers.get('origin') !== origin) return false
  if (method === 'GET') return true

  const type = headers.get('content-type')?.split(';')[0]?.trim()
  return headers.get('origin') === origin
    && (mediaUpload ? isUploadMediaType(type) : type === 'application/json')
    && token.test(headers.get('x-csrf-token') ?? '')
}

export function adminCookieHeader(getCookie: (name: string) => string | undefined): string {
  return cookieNames.flatMap((name) => {
    const value = getCookie(name)
    return value && token.test(value) ? [`${name}=${value}`] : []
  }).join('; ')
}

export function allowedSetCookie(line: string): boolean {
  const [cookie, ...attrs] = line.split(';')
  if (!cookie || /[\r\n]/.test(line)) return false
  const [name, value, extra] = cookie.split('=')
  if (extra !== undefined || !name || !cookieNames.includes(name) || (value !== '' && !token.test(value ?? ''))) return false
  const attributes = attrs.map(attr => attr.trim().toLowerCase())
  return attributes.filter(attr => attr.startsWith('path=')).length === 1
    && attributes.includes('path=/')
    && attributes.includes('httponly')
    && attributes.includes('secure')
    && attributes.filter(attr => attr.startsWith('samesite=')).length === 1
    && attributes.includes('samesite=lax')
    && (value !== '' || attributes.includes('max-age=0'))
    && !attributes.some(attr => attr.startsWith('domain='))
}

export function uploadLength(value: string | undefined): number | undefined {
  if (!value || !/^[1-9]\d{0,6}$/.test(value)) return
  const length = Number(value)
  return length <= mediaLimit ? length : undefined
}

export function allowedAdminCookies(path: string, cookies: string[]): boolean {
  if (cookies.length === 0) return true
  if (path !== '/api/v1/admin/session' || cookies.length > cookieNames.length) return false

  return cookies.every(allowedSetCookie) && new Set(cookies.map(cookie => cookie.split('=')[0])).size === cookies.length
}
