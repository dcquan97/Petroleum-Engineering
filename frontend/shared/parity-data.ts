import type { ItemList } from './admin.ts'
import type { PublicRecord } from './public-content.ts'

export type ListedItem = ItemList['items'][number]

export function filterContent(items: readonly ListedItem[], query: string, status: string, kind: string): ListedItem[] {
  const needle = query.trim().toLocaleLowerCase()
  return items.filter(item => (!status || item.status === status) && (!kind || item.kind === kind)
    && (!needle || [item.title, item.slug, item.summary].some(text => text.toLocaleLowerCase().includes(needle))))
}

export function reviewYear(record: PublicRecord): string {
  return record.academic?.reviewedAt.slice(0, 4) ?? ''
}

export function filterEvidence(records: readonly PublicRecord[], kind: string, year: string): PublicRecord[] {
  return records.filter(record => (!kind || record.academic?.kind === kind) && (!year || reviewYear(record) === year))
}

export function publicationReviewCounts(records: readonly PublicRecord[]) {
  const counts = new Map<string, number>()
  for (const record of records) {
    const year = reviewYear(record)
    if (record.academic?.kind === 'publication' && year) counts.set(year, (counts.get(year) ?? 0) + 1)
  }
  return [...counts.entries()].sort(([first], [second]) => first.localeCompare(second))
}

export async function fetchDashboardItems(fetchPage: (offset: number) => Promise<ItemList>) {
  const items = new Map<number, ListedItem>()
  const pageSize = 50
  const maxPages = 5
  for (let page = 0; page < maxPages; page++) {
    const result = await fetchPage(page * pageSize)
    for (const item of result.items) items.set(item.id, item)
    if (!result.hasMore) return { items: [...items.values()], limited: false }
  }
  return { items: [...items.values()], limited: true }
}

export function summariseDashboard(items: readonly ListedItem[], now: Date) {
  const posts = items.filter(item => item.kind === 'post')
  const pages = items.filter(item => item.kind === 'page').length
  const published = posts.filter(item => item.status === 'published').length
  const months = Array.from({ length: 6 }, (_, index) => {
    const key = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1)).toISOString().slice(0, 7)
    return { key, count: posts.filter(post => post.updatedAt?.startsWith(key)).length }
  })
  const recent = [...items].filter(item => item.updatedAt)
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 5)
  return { posts: posts.length, pages, published, drafts: posts.length - published, months, recent }
}
