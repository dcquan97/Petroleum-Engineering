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
  const csrf = useState('cms-csrf', () => '')
  const requestCookie = import.meta.server ? useRequestHeader('cookie') : undefined

  function refresh() {
    return request<SessionResponse>('session')
  }

  async function request<T>(path: string, method: AdminMethod = 'GET', body?: object, upload?: { label: string, type: UploadMediaType }): Promise<T> {
    const headers = new Headers()
    if (requestCookie) headers.set('cookie', requestCookie)
    if (method !== 'GET') {
      if (!csrf.value) await refresh()
      if (upload) {
        headers.set('content-type', upload.type)
        headers.set('x-media-label', encodeURIComponent(upload.label))
      } else {
        headers.set('content-type', 'application/json')
      }
      headers.set('x-csrf-token', csrf.value)
    }

    try {
      const result = await $fetch<T>(`/api/v1/admin/${path}`, { method, body, headers, credentials: 'same-origin', retry: 0 })
      if (path === 'session') {
        if (!isSessionResponse(result)) throw new Error('Invalid session response')
        identity.value = result.identity
        if (import.meta.client) csrf.value = result.csrfToken
      }
      return result as T
    } catch (error) {
      if ((path === 'session' && method === 'GET') || (error as { statusCode?: number }).statusCode === 401) {
        identity.value = null
        csrf.value = ''
      }
      throw error
    }
  }

  return { identity, refresh, request }
}
