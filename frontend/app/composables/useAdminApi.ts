import type { UploadMediaType } from '#shared/website'
import { isSessionResponse } from '#shared/admin'
import type { Identity, ItemList, SessionResponse } from '#shared/admin'

type AdminMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export function adminError(error: unknown): string {
  const result = error as { statusCode?: number, data?: { error?: string, messages?: string[] } }
  if (Array.isArray(result.data?.messages) && result.data.messages.length) {
    return result.data.messages.join(' ')
  }
  switch (result.statusCode) {
    case 401: return result.data?.error === 'invalid_login' ? 'Thông tin đăng nhập không hợp lệ.' : 'Phiên đã hết hạn. Vui lòng đăng nhập lại.'
    case 403: return 'Yêu cầu bị từ chối. Kiểm tra quyền hoặc tải lại trang.'
    case 404: return 'Không tìm thấy nội dung.'
    case 409: return 'Nội dung đã thay đổi hoặc mã đường dẫn đã được sử dụng. Hãy tải lại trước khi thử lại.'
    case 413: return 'Tệp vượt giới hạn dung lượng.'
    case 422: return 'Kiểm tra lại dữ liệu hoặc định dạng tệp.'
    case 429: return 'Có quá nhiều lần đăng nhập. Vui lòng thử lại sau một phút.'
    default: return 'Không thể hoàn thành yêu cầu. Vui lòng thử lại.'
  }
}

// Never serialize private data into the Nuxt payload or persist it across reloads.
// Only reuse these views after the route middleware has checked the session.
const tab = import.meta.client ? {
  channel: undefined as BroadcastChannel | undefined,
  pending: new Map<string, Promise<unknown>>(),
  views: new Map<string, { time: number, data: unknown }>(),
  filters: new Map<string, { query: string, status: string, kind: string, offset: number, scroll: number }>(),
} : undefined

function invalidate(session = false) {
  tab?.views.clear()
  tab?.pending.clear()
  if (session) tab?.filters.clear()
}

export function useAdminApi() {
  const identity = useState<Identity | null>('cms-identity', () => null)
  const generation = useState('cms-session-generation', () => 0)
  const csrf = useState('cms-csrf', () => '')
  const requestCookie = import.meta.server ? useRequestHeader('cookie') : undefined

  function peek<T>(path: string): T | undefined {
    const row = tab?.views.get(path)
    if (identity.value && csrf.value && row && Date.now() - row.time < 60_000) return structuredClone(row.data) as T
  }

  function listFilters(scope: string) {
    const previous = tab?.filters.get(scope)
    if (previous) return previous
    const values = reactive({ query: '', status: '', kind: '', offset: 0, scroll: 0 })
    if (identity.value) tab?.filters.set(scope, values)
    return values
  }

  // Use the same channel for sending and receiving. A second instance
  // would deliver our own login to this tab as a remote sign-out.
  function listenForSessionChanges() {
    if (!tab || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('pe-cms-session')
    tab.channel = channel
    channel.onmessage = (event) => {
      if (event.data === 'changed' && identity.value) clearSession()
    }
    return () => {
      channel.close()
      if (tab.channel === channel) tab.channel = undefined
    }
  }

  function clearSession() {
    invalidate(true)
    if (identity.value || csrf.value) generation.value++
    identity.value = null
    csrf.value = ''
  }

  async function getPng(id: number, signal: AbortSignal) {
    const started = generation.value
    try {
      const response = await $fetch<Blob>(`/api/v1/admin/media/${id}/file`, {
        responseType: 'blob', retry: 0, cache: 'no-store', credentials: 'same-origin', signal,
      })
      if (started !== generation.value || !identity.value || response.type !== 'image/png') return
      return response
    } catch (error) {
      if (started === generation.value && (error as { statusCode?: number }).statusCode === 401) clearSession()
      throw error
    }
  }

  function refresh() {
    return request<SessionResponse>('session')
  }

  function contentPage(offset: number, scope: 'general' | 'academic', filter = '') {
    const path = `content?offset=${offset}&scope=${scope}`
    return {
      previous: () => peek<ItemList>(path + filter),
      read: () => request<ItemList>(path, 'GET', undefined, undefined, filter),
    }
  }

  function request<T>(path: string, method: AdminMethod = 'GET', body?: object, upload?: { label: string, type: UploadMediaType }, filter = ''): Promise<T> {
    const view = /^(?:pages|media|website|content\?offset=\d+&scope=(general|academic))$/.test(path)
    if (!tab || method !== 'GET' || (!view && path !== 'session')) return send<T>(path, method, body, upload)
    const key = path + filter
    const pending = tab.pending.get(key)
    if (pending) return pending as Promise<T>
    const task = send<T>(path, method, undefined, undefined, filter).then((data) => {
      if (view && identity.value && tab.pending.get(key) === task) {
        if (tab.views.size >= 12) tab.views.delete(tab.views.keys().next().value ?? '')
        tab.views.set(key, { time: Date.now(), data: structuredClone(data) })
      }
      return data
    }).finally(() => {
      if (tab.pending.get(key) === task) tab.pending.delete(key)
    })
    tab.pending.set(key, task)
    return task
  }

  async function send<T>(path: string, method: AdminMethod = 'GET', body?: object, upload?: { label: string, type: UploadMediaType }, filter = ''): Promise<T> {
    const headers = new Headers()
    if (filter) headers.set('x-cms-filter', filter)
    if (requestCookie) headers.set('cookie', requestCookie)
    if (method !== 'GET') {
      if (!csrf.value) {
        const previous = identity.value
        await refresh()
        if (previous && (previous.site.slug !== identity.value?.site.slug || previous.role !== identity.value?.role)) {
          throw new Error('Session changed before request')
        }
      }
      if (upload) {
        headers.set('content-type', upload.type)
        headers.set('x-media-label', encodeURIComponent(upload.label))
      } else {
        headers.set('content-type', 'application/json')
      }
      headers.set('x-csrf-token', csrf.value)
    }

    const started = generation.value
    try {
      const result = await $fetch<T>(`/api/v1/admin/${path}`, { method, body, headers, credentials: 'same-origin', cache: 'no-store', retry: 0 })
      if (started !== generation.value) throw new Error('Session changed during request')
      if (method !== 'GET') invalidate()
      if (path === 'session') {
        if (!isSessionResponse(result)) throw new Error('Invalid session response')
        const previous = identity.value
        const next = result.identity
        if (previous?.site.slug !== next?.site.slug || previous?.role !== next?.role
          || (import.meta.client && (method !== 'GET' || (csrf.value && csrf.value !== result.csrfToken)))) {
          invalidate(true)
          generation.value++
        }
        identity.value = next
        if (import.meta.client) {
          csrf.value = result.csrfToken
          if (method !== 'GET') tab?.channel?.postMessage('changed')
        }
      }
      return result as T
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (started === generation.value && status === 403) invalidate(true)
      // Invalid credentials for an anonymous login are not a lost session.
      // Resetting its generation remounts the form and erases the error.
      const anonymousSignIn = path === 'session' && method === 'POST' && !identity.value
      if (started === generation.value && ((path === 'session' && method === 'GET')
        || (status === 401 && !anonymousSignIn))) clearSession()
      throw error
    }
  }

  return { identity, generation, refresh, request, getPng, clearSession, listenForSessionChanges, peek, listFilters, contentPage }
}
