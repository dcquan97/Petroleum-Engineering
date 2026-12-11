import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectionAcademicKinds } from '../shared/academic.ts'
import { parsePublishedList, parsePublishedPost } from '../shared/public-content.ts'
import { loadPublicList } from '../server/utils/published-gateway.ts'

const faculty = {
  slug: 'offline-test-record',
  title: 'Test record',
  summary: 'Test summary.',
  paragraphs: ['Test body.'],
  status: 'published',
  verificationStatus: 'approved',
  publishedAt: '2026-01-01T12:00:00.300Z',
  reviewedAt: '2026-01-01T11:00:00.200Z',
  academicKind: 'faculty',
  evidenceSource: 'Test source',
  sourceUrl: 'https://source.example.test/reference',
  reviewerId: 123,
}

test('academic collections require a matching kind and approved, chronological HTTPS evidence', () => {
  const invalid = [
    { status: 'draft' }, { verificationStatus: 'pending' }, { sourceUrl: undefined }, { sourceUrl: 'https://name@example.test' },
    { evidenceSource: '' }, { academicKind: undefined }, { academicKind: 'publication' }, { reviewedAt: '2026-01-02T00:00:00Z' },
  ]
  const records = parsePublishedList({ records: [...invalid.map(change => ({ ...faculty, ...change })), faculty] }, collectionAcademicKinds('people'))
  assert.equal(records.length, 1)
  assert.equal(records[0].academic.kind, 'faculty')
  assert.equal(records[0].academic.evidenceSource, faculty.evidenceSource)
  assert.equal(records[0].academic.reviewedAt, faculty.reviewedAt)
  assert.equal('reviewerId' in records[0], false)
  assert.equal(records[0].sourceUrl, faculty.sourceUrl)
  assert.deepEqual(parsePublishedList({ records: [faculty] }), [])
  assert.equal(parsePublishedPost({ record: faculty }, faculty.slug), undefined)
})

test('research keeps independently sourced themes and publications with a shared slug', async () => {
  const fetcher = async (url) => {
    assert.equal(url.pathname, '/api/v1/public/research')
    return Response.json({ records: [
      { ...faculty, academicKind: 'research_theme' }, { ...faculty, academicKind: 'publication' }, faculty,
    ] })
  }
  const list = await loadPublicList({ enabled: true, origin: 'https://cms.example.test', fetcher }, 'research')
  assert.equal(list.state, 'ready')
  assert.deepEqual(list.records.map(record => record.academic.kind), ['research_theme', 'publication'])
})

test('an upstream list containing only unverified or wrong-kind records renders empty', async () => {
  const fetcher = async () => Response.json({ records: [
    faculty, { ...faculty, academicKind: 'programme', verificationStatus: 'pending' },
  ] })
  const list = await loadPublicList({ enabled: true, origin: 'https://cms.example.test', fetcher }, 'programme')
  assert.deepEqual(list, { state: 'empty', records: [] })
})

test('impact rejects unpublished and unmeasured values', () => {
  const base = { ...faculty, academicKind: 'impact_indicator' }
  const records = parsePublishedList({ records: [
    base,
    { ...base, status: 'draft', academicDetail: 'Private value and period' },
    { ...base, academicDetail: 'Fixture value and period' },
  ] }, collectionAcademicKinds('impact'))
  assert.deepEqual(records.map(record => record.academic.detail), ['Fixture value and period'])
})
