import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parsePublishedList, parsePublishedPost, parsePublishedRecord, safeHttpsUrl } from '../shared/public-content.ts'
import { loadPublicList, loadPublicPost, publicNewsReferencesCover } from '../server/utils/published-gateway.ts'

const verified = {
  slug: 'reviewed-record',
  title: 'Reviewed record',
  summary: 'Published summary.',
  paragraphs: ['Plain text.'],
  publishedAt: '2025-12-03T09:00:00Z',
  reviewedAt: '2025-12-03T08:00:00Z',
  status: 'published',
  verificationStatus: 'approved',
}
const origin = 'https://cms.example.test'

test('publishes only explicitly verified, reviewed, currently published records', () => {
  const invalid = [
    { status: 'draft' },
    { status: undefined },
    { verificationStatus: 'pending' },
    { verificationStatus: undefined },
    { reviewedAt: undefined },
    { reviewedAt: '2025-02-31T08:00:00Z' },
    { publishedAt: '2999-01-01T00:00:00Z' },
    { slug: 'a/../../admin' },
    { paragraphs: [''] },
  ]

  for (const change of invalid) {
    assert.equal(parsePublishedRecord({ ...verified, ...change }), undefined)
  }
  const records = parsePublishedList({
    records: [...invalid.map(change => ({ ...verified, ...change })), verified, verified],
  })
  assert.deepEqual(records?.map(record => record.slug), ['reviewed-record'])
  assert.equal(parsePublishedList({}), undefined)
  assert.equal(parsePublishedPost({ record: verified }, 'other-record'), undefined)
})

test('only uses absolute HTTPS links with no credentials or control whitespace', () => {
  for (const link of [
    'javascript:alert(1)', 'data:text/html,test', '//example.test/a',
    'http://example.test/a', '/private', 'https://name@example.test',
    'https://example.test/a\nb', 'https:\\\\example.test',
  ]) {
    assert.equal(safeHttpsUrl(link), undefined)
    assert.equal(parsePublishedRecord({ ...verified, sourceUrl: link })?.sourceUrl, undefined)
  }
  const sourceUrl = 'https://example.test/source?q=reference'
  assert.equal(parsePublishedRecord({ ...verified, sourceUrl })?.sourceUrl, sourceUrl)
})

test('disabled content returns deliberate empty or missing states without fetching', async () => {
  let calls = 0
  const options = { enabled: false, origin, fetcher: async () => { calls++; return Response.json({}) } }
  assert.deepEqual(await loadPublicList(options, 'news'), { state: 'empty', records: [] })
  assert.deepEqual(await loadPublicPost(options, 'reviewed-record'), { state: 'missing' })
  assert.equal(calls, 0)
})

test('gateway uses fixed GET paths and strips unpublished fields and records', async () => {
  const calls = []
  const fetcher = async (url, options) => {
    calls.push(url.href)
    assert.deepEqual(options.headers, { accept: 'application/json' })
    assert.equal(options.redirect, 'error')
    return Response.json(url.pathname.endsWith('/news')
      ? { records: [{ ...verified, status: 'draft' }, { ...verified, internalNotes: 'discard' }] }
      : { record: verified })
  }

  const options = { enabled: true, origin, fetcher }
  const list = await loadPublicList(options, 'news')
  assert.equal(list.state, 'ready')
  assert.equal(list.records.length, 1)
  assert.equal('internalNotes' in list.records[0], false)
  assert.equal((await loadPublicPost(options, 'reviewed-record')).state, 'ready')
  assert.deepEqual(calls, [`${origin}/api/v1/public/news`, `${origin}/api/v1/public/news/reviewed-record`])
})

test('handles empty, missing, malformed, oversized and unavailable upstream responses', async () => {
  const options = { enabled: true, origin }
  const missing = async () => new Response(null, { status: 404 })
  const down = async () => new Response(null, { status: 503 })
  const invalid = async () => Response.json({ records: 'invalid' })
  const oversized = async () => Response.json({ records: [], padding: 'a'.repeat(600000) })
  const draft = async () => Response.json({ record: { ...verified, status: 'draft' } })

  assert.equal((await loadPublicList({ ...options, fetcher: async () => Response.json({ records: [] }) }, 'research')).state, 'empty')
  assert.equal((await loadPublicPost({ ...options, fetcher: missing }, 'reviewed-record')).state, 'missing')
  assert.equal((await loadPublicPost({ ...options, fetcher: draft }, 'reviewed-record')).state, 'missing')
  assert.equal((await loadPublicPost({ ...options, fetcher: down }, 'reviewed-record')).state, 'unavailable')
  for (const fetcher of [down, invalid, oversized]) {
    assert.equal((await loadPublicList({ ...options, fetcher }, 'news')).state, 'unavailable')
  }
})


test('a News cover must match the current published snapshot and UUID', async () => {
  const slug = verified.slug
  const key = '11111111-1111-4111-8111-111111111111'
  const otherKey = '22222222-2222-4222-8222-222222222222'
  const cover = { key, alt: 'Illustrated cover', caption: 'Illustration' }
  const articleDocument = { version: 2, cover, doc: { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Plain text.' }] },
    { type: 'articleImage', attrs: { ...cover, key: otherKey } },
  ] } }
  let snapshot = { ...verified, articleDocument }
  const options = { enabled: true, origin, fetcher: async (url) => {
    assert.equal(url.pathname, '/api/v1/public/news/' + slug)
    return Response.json({ record: snapshot })
  } }
  assert.equal(await publicNewsReferencesCover(options, slug, key), true)
  assert.equal(await publicNewsReferencesCover(options, slug, otherKey), false)
  for (const [badSlug, badKey] of [['../private', key], [slug, '../admin'], [slug, 'invalid']]) {
    assert.equal(await publicNewsReferencesCover({ ...options, fetcher: () => assert.fail('unexpected fetch') }, badSlug, badKey), false)
  }
  assert.equal(await publicNewsReferencesCover({ ...options, enabled: false }, slug, key), false)
  for (const change of [{ status: 'draft' }, { verificationStatus: 'pending' }, { slug: 'different-post' },
    { articleDocument: { ...articleDocument, cover: undefined } }, { articleDocument: undefined }]) {
    snapshot = { ...verified, articleDocument, ...change }
    assert.equal(await publicNewsReferencesCover(options, slug, key), false)
  }
})
