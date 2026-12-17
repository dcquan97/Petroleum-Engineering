import { safeHttpsUrl } from '../lib/safe-url.ts'
import { isSlug, publicPaths } from '../lib/site-routes.ts'

export type MenuEntry = { label: string, target: string, visible: boolean }
export const websiteFields = {
  name: 100,
  description: 180,
  banner_title: 100,
  banner_text: 350,
  banner_alt: 180,
  contact_text: 500,
  contact_url: 2048,
  logo_key: 36,
  banner_key: 36,
} as const
export type WebsiteDraft = Record<keyof typeof websiteFields, string> & { menu: MenuEntry[] | null }
export type WebsiteStatus = { draft: Partial<WebsiteDraft>, published: boolean, version: number, publishedSettings?: WebsiteDraft | null }
export type MediaType = 'image/png' | 'application/pdf'
export const uploadMediaTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'] as const
export type UploadMediaType = typeof uploadMediaTypes[number]
export type MediaAsset = { id: number, key: string, label: string, mediaType: MediaType, byteSize: number, published: boolean }
export const mediaLimit = 2 * 1024 * 1024

export function isMediaType(type: unknown): type is MediaType {
  return type === 'image/png' || type === 'application/pdf'
}

export function isUploadMediaType(type: unknown): type is UploadMediaType {
  return uploadMediaTypes.some(candidate => type === candidate)
}

export function mediaUploadType(type: string, filename: string): UploadMediaType | undefined {
  if (isUploadMediaType(type)) return type
  if (type && type !== 'application/octet-stream') return

  const extension = /\.(png|jpe?g|webp|pdf)$/i.exec(filename)?.[1]?.toLowerCase()
  const known: Record<string, UploadMediaType> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf',
  }
  return extension ? known[extension] : undefined
}

export function matchesMediaSignature(bytes: Uint8Array, type: MediaType): boolean {
  const signature = type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10] : [37, 80, 68, 70, 45]
  return signature.every((byte, index) => bytes[index] === byte)
}

export function mediaPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)) return
  return `/api/v1/public/media/${value}`
}

export function newsCoverPath(slug: unknown, key: unknown): string | undefined {
  if (!isSlug(slug) || typeof key !== 'string' || !mediaPath(key)) return
  return `/api/v1/public/news/${slug}/cover/${key}`
}

export function isInternalTarget(target: string) {
  return Object.values(publicPaths).some(path => path === target)
}

export function safeMenuEntry(value: unknown): MenuEntry | undefined {
  if (!value || typeof value !== 'object' || !('label' in value) || !('target' in value) || !('visible' in value)) return
  const { label, target, visible } = value
  if (typeof label !== 'string' || !label.trim() || label.length > 70 || typeof target !== 'string' || typeof visible !== 'boolean') return
  if (isInternalTarget(target)) return { label, target, visible }

  const url = safeHttpsUrl(target)
  return url ? { label, target: url.href, visible } : undefined
}

export function emptyWebsite(): WebsiteDraft {
  return { name: '', description: '', banner_title: '', banner_text: '', banner_alt: '', contact_text: '', contact_url: '', logo_key: '', banner_key: '', menu: null }
}

export function parsePublicWebsite(input: unknown): WebsiteDraft | null {
  if (!input || typeof input !== 'object' || !('state' in input) || input.state !== 'published'
    || !('settings' in input) || !input.settings || typeof input.settings !== 'object') return null
  const candidate = input.settings as Record<string, unknown>
  const result = emptyWebsite()
  for (const field of Object.keys(websiteFields) as (keyof typeof websiteFields)[]) {
    const value = candidate[field]
    if (typeof value === 'string' && value.length <= websiteFields[field]) result[field] = value.trim()
  }
  if (!result.name) return null

  result.contact_url = safeHttpsUrl(result.contact_url)?.href ?? ''
  for (const key of ['logo_key', 'banner_key'] as const) {
    if (!mediaPath(result[key])) result[key] = ''
  }
  if (Array.isArray(candidate.menu) && candidate.menu.length <= 16) {
    result.menu = candidate.menu.flatMap((entry) => {
      const safe = safeMenuEntry(entry)
      return safe?.visible ? [safe] : []
    })
  }
  return result
}
