import type { ArticleDocument } from '../lib/article-document.ts'
import type { VisualLayout } from './visual-page.ts'
import type { AcademicKind } from './academic.ts'

export type Role = 'site_admin' | 'editor' | 'publisher'
export type Identity = { role: Role, site: { slug: string, name: string } }
export type SessionResponse = { identity: Identity | null, csrfToken: string }
export type ContentFields = { title: string, summary: string, body: string }
export type ItemKind = 'page' | 'post' | AcademicKind
export type ReviewState = 'draft' | 'pending' | 'approved'
export type EvidenceFields = { academicDetail: string, evidenceSource: string, sourceUrl: string }
export type Item = ContentFields & {
  id: number
  kind: ItemKind
  slug: string
  status: 'draft' | 'published'
  version: number
  visualLayout?: VisualLayout | null
  articleDocument?: ArticleDocument | null
  publishCoverWithPost?: boolean
  publicVersionPublishedAt?: string | null
  updatedAt?: string
  academicDetail?: string
  evidenceSource?: string
  sourceUrl?: string
  reviewState?: ReviewState
  reviewedAt?: string | null
  reviewerId?: number | null
}
export type ItemList = { items: Omit<Item, 'body'>[], hasMore: boolean }
export type Revision = { id: number, action: string, actorId: number, createdAt: string, snapshot: ContentFields & { article_document?: ArticleDocument | null, academic_detail?: string, evidence_source?: string, source_url?: string, review_state?: ReviewState } }

export function canPublish(role: Role | undefined): boolean {
  return role === 'site_admin' || role === 'publisher'
}

export function isSessionResponse(value: unknown): value is SessionResponse {
  if (!value || typeof value !== 'object' || !('identity' in value) || !('csrfToken' in value)
    || typeof value.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value.csrfToken)) return false
  if (value.identity === null) return true
  const identity = value.identity
  if (!identity || typeof identity !== 'object' || !('role' in identity) || !('site' in identity)
    || (identity.role !== 'site_admin' && identity.role !== 'editor' && identity.role !== 'publisher')) return false

  return !!identity.site && typeof identity.site === 'object'
    && 'slug' in identity.site && typeof identity.site.slug === 'string'
    && 'name' in identity.site && typeof identity.site.name === 'string'
}
