import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchDashboardItems, filterContent, filterEvidence, publicationReviewCounts, summariseDashboard } from '../shared/parity-data.ts'
import { competencies, navigationLabels, navigationRows } from '../app/utils/parity-copy.ts'
import { publicPaths } from '../shared/site-routes.ts'

const first = { id: 1, kind: 'post', status: 'published', title: 'Process safety', slug: 'safety', summary: 'Research', updatedAt: '2026-12-01T00:00:00Z' }
const second = { id: 2, kind: 'post', status: 'draft', title: 'Review', slug: 'review', summary: 'Pipelines', updatedAt: '2026-11-01T00:00:00Z' }
const page = { id: 3, kind: 'page', status: 'published', title: 'About', slug: 'about', summary: '', updatedAt: '2026-12-02T00:00:00Z' }

test('original navigation labels cover all canonical routes and all six competency illustrations', () => {
  assert.deepEqual(Object.keys(navigationLabels), Object.keys(publicPaths))
  const pages = navigationRows.flatMap(row => [...row.pages])
  assert.deepEqual(pages.sort(), Object.keys(publicPaths).sort())
  assert.deepEqual(navigationRows.map(row => row.pages.length), [5, 6])
  assert.equal(competencies.length, 6)
  assert.equal(new Set(competencies.map(item => item.path)).size, 6)
})

test('filters visible authorized rows by text, type and status', () => {
  assert.deepEqual(filterContent([first, second, page], ' PIPELINE ', 'draft', 'post'), [second])
  assert.deepEqual(filterContent([first], 'safety', 'draft', 'post'), [])
  assert.deepEqual(filterContent([page], '', 'published', 'post'), [])
})

test('dashboard distinguishes updated posts from pages and caps paginated reads', async () => {
  const offsets = []
  const result = await fetchDashboardItems(async (offset) => {
    offsets.push(offset)
    return { items: offset ? [page] : [first, second], hasMore: true }
  })
  assert.deepEqual(offsets, [0, 50, 100, 150, 200])
  assert.equal(result.limited, true)
  const dashboard = summariseDashboard(result.items, new Date('2026-12-10T00:00:00Z'))
  assert.deepEqual([dashboard.posts, dashboard.pages, dashboard.published, dashboard.drafts], [2, 1, 1, 1])
  assert.deepEqual(dashboard.months.slice(-2), [{ key: '2026-11', count: 1 }, { key: '2026-12', count: 1 }])
  assert.deepEqual(dashboard.recent.map(item => item.id), [3, 1, 2])
  assert.deepEqual(await fetchDashboardItems(async () => ({ items: [], hasMore: false })), { items: [], limited: false })
  await assert.rejects(fetchDashboardItems(async () => { throw new Error('Unauthorized') }), /Unauthorized/)
})

test('research filtering uses explicitly reviewed API records', () => {
  const publication = { slug: 'sample-publication', academic: { kind: 'publication', reviewedAt: '2026-01-01' } }
  const theme = { slug: 'sample-theme', academic: { kind: 'research_theme', reviewedAt: '2025-01-01' } }
  assert.deepEqual(filterEvidence([publication, theme], 'publication', '2026'), [publication])
  assert.deepEqual(filterEvidence([publication, theme], '', '2025'), [theme])
  assert.deepEqual(publicationReviewCounts([publication, theme]), [['2026', 1]])
})
