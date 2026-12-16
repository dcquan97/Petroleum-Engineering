import { parseArticleDocument } from '../lib/article-document.ts'
import { articlePreviewParagraphs } from '../lib/article-preview.ts'
import type { ArticleDocument } from '../lib/article-document.ts'
import { safeHttpsUrl } from '../lib/safe-url.ts'
import { isAcademicKind } from './academic.ts'
import type { AcademicKind } from './academic.ts'
import { isPublicPage, isSlug } from '../lib/site-routes.ts'

import { parseVisualLayout } from '../lib/visual-page.ts'
import type { VisualLayout } from '../lib/visual-page.ts'

export { safeHttpsUrl } from '../lib/safe-url.ts'

export const collections = ['research', 'programme', 'people', 'global', 'alumni', 'news', 'impact'] as const
export type Collection = typeof collections[number]

export type PublicRecord = {
  slug: string
  title: string
  summary: string
  publishedAt: string
  paragraphs: string[]
  visualLayout?: VisualLayout
  articleDocument?: ArticleDocument
  sourceUrl?: string
  academic?: {
    kind: AcademicKind
    detail?: string
    evidenceSource: string
    reviewedAt: string
  }
}
export type ListResult = { state: 'ready' | 'empty' | 'unavailable', records: PublicRecord[] }
export type PostResult =
  | { state: 'ready', record: PublicRecord }
  | { state: 'missing' | 'unavailable' }

export function isCollection(value: unknown): value is Collection {
  return collections.some(collection => collection === value)
}

function safeText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit && value.trim().length > 0
}

function publishedDate(value: unknown, now: number): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp) || timestamp > now) return false
  const iso = new Date(timestamp).toISOString()
  return value === iso || value === iso.replace('.000Z', 'Z')
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

export function parsePublishedRecord(value: unknown, now = Date.now(), fixedPage = false): PublicRecord | undefined {
  const record = object(value)
  if (!record) return
  const { slug, title, summary, publishedAt, reviewedAt, status, verificationStatus } = record
  if (
    status !== 'published' || verificationStatus !== 'approved'
    || !publishedDate(publishedAt, now) || !publishedDate(reviewedAt, now)
    || !isSlug(slug) || !safeText(title, 180) || !safeText(summary, 700)
  ) return

  const paragraphs: string[] = []
  if (record.paragraphs !== undefined) {
    if (!Array.isArray(record.paragraphs) || record.paragraphs.length > 30) return
    for (const paragraph of record.paragraphs) {
      if (typeof paragraph !== 'string' || paragraph.length > 6000
        || [...paragraph].length > 3000 || !/[^\p{White_Space}]/u.test(paragraph)) return
      paragraphs.push(paragraph)
    }
  }
  const sourceUrl = safeHttpsUrl(record.sourceUrl)?.href
  const result: PublicRecord = { slug, title, summary, publishedAt, paragraphs, sourceUrl }
  if (record.academicKind !== undefined) {
    const { academicKind, academicDetail, evidenceSource } = record
    if (!isAcademicKind(academicKind) || !sourceUrl || !safeText(evidenceSource, 180)
      || Date.parse(reviewedAt) > Date.parse(publishedAt)) return
    if (academicKind === 'impact_indicator' && !safeText(academicDetail, 180)) return
    result.academic = {
      kind: academicKind, detail: safeText(academicDetail, 180) ? academicDetail : undefined,
      evidenceSource, reviewedAt,
    }
  }
  if (fixedPage && isPublicPage(slug)) {
    const visualLayout = parseVisualLayout(record.visualLayout, slug)
    if (visualLayout) result.visualLayout = visualLayout
  }
  return result
}

export function parsePublishedList(value: unknown, allowedKinds?: readonly AcademicKind[]): PublicRecord[] | undefined {
  const records = object(value)?.records
  if (!Array.isArray(records) || records.length > 100) return

  const published = new Map<string, PublicRecord>()
  for (const entry of records) {
    const record = parsePublishedRecord(entry)
    if (!record || (allowedKinds ? !record.academic || !allowedKinds.includes(record.academic.kind) : record.academic)) continue
    const key = `${record.academic?.kind ?? 'general'}:${record.slug}`
    if (!published.has(key)) published.set(key, record)
  }
  return [...published.values()]
}

export function parsePublishedPost(value: unknown, slug: string, fixedPage = false): PublicRecord | undefined {
  const record = parsePublishedRecord(object(value)?.record, Date.now(), fixedPage)
  if (!record || record.slug !== slug || record.academic) return
  if (!fixedPage) {
    const article = parseArticleDocument(object(object(value)?.record)?.articleDocument)
    if (article) {
      const paragraphs = articlePreviewParagraphs(article.body)
      if (paragraphs.length === record.paragraphs.length
        && paragraphs.every((paragraph, index) => paragraph === record.paragraphs[index])) {
        record.articleDocument = article.document
      }
    }
  }
  return record
}
