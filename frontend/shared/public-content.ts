import { isAcademicKind } from './academic.ts'
import type { AcademicKind } from './academic.ts'
import { isSlug } from './site-routes.ts'

export const collections = ['research', 'programme', 'people', 'global', 'alumni', 'news', 'impact'] as const
export type Collection = typeof collections[number]

export type PublicRecord = {
  slug: string
  title: string
  summary: string
  publishedAt: string
  paragraphs: string[]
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

export function safeHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\u0000-\u001f\u007f\\]/.test(value) || !value.startsWith('https://')) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url
  } catch {
    return
  }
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

export function parsePublishedRecord(value: unknown, now = Date.now()): PublicRecord | undefined {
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
      if (!safeText(paragraph, 3000)) return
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

export function parsePublishedPost(value: unknown, slug: string): PublicRecord | undefined {
  const record = parsePublishedRecord(object(value)?.record)
  return record?.slug === slug && !record.academic ? record : undefined
}
