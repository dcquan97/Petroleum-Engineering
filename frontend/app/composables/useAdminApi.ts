import type { UploadMediaType } from '#shared/website'
import { isSessionResponse } from '#shared/admin'
import type { Identity, SessionResponse } from '#shared/admin'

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

export function useAdminApi() {
  const identity = useState<Identity | null>('cms-identity', () => null)
  const generation = useState('cms-session-generation', () => 0)
  const csrf = useState('cms-csrf', () => '')
  const requestCookie = import.meta.server ? useRequestHeader('cookie') : undefined

  function clearSession() {
    if (identity.value || csrf.value) generation.value++
    identity.value = null
    csrf.value = ''
  }

  async function getPng(id: number, signal: AbortSignal) {
    const started = generation.value
    try {
      const response = await $fetch<Blob, 'blob'>(`/api/v1/admin/media/${id}/file`, {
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

  async function request<T>(path: string, method: AdminMethod = 'GET', body?: object, upload?: { label: string, type: UploadMediaType }): Promise<T> {
    const headers = new Headers()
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
      if (path === 'session') {
        if (!isSessionResponse(result)) throw new Error('Invalid session response')
        const previous = identity.value
        const next = result.identity
        if (previous?.site.slug !== next?.site.slug || previous?.role !== next?.role
          || (import.meta.client && (method !== 'GET' || (csrf.value && csrf.value !== result.csrfToken)))) generation.value++
        identity.value = next
        if (import.meta.client) {
          csrf.value = result.csrfToken
          if (method !== 'GET' && typeof BroadcastChannel !== 'undefined') {
            const channel = new BroadcastChannel('pe-cms-session')
            channel.postMessage('changed')
            channel.close()
          }
        }
      }
      return result as T
    } catch (error) {
      if (started === generation.value && ((path === 'session' && method === 'GET')
        || (error as { statusCode?: number }).statusCode === 401)) clearSession()
      throw error
    }
  }

  return { identity, generation, refresh, request, getPng, clearSession }
}
