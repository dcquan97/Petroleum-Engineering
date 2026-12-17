import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articleMatchesPublished } from '../lib/admin-public-article.ts'

test('compares saved fields to the published snapshot rather than the draft status flag', () => {
  const saved = { slug: 'post', title: 'Post', summary: 'Lead', body: 'First\n\nSecond', status: 'published' }
  const live = { slug: saved.slug, title: saved.title, summary: saved.summary, paragraphs: ['First','Second'] }
  assert.equal(articleMatchesPublished(saved, live), true)
  assert.equal(articleMatchesPublished({ ...saved, summary: 'Draft lead' }, live), false)
  assert.equal(articleMatchesPublished({ ...saved, body: 'Private draft' }, live), false)
  assert.equal(articleMatchesPublished({ ...saved, slug: 'another-post' }, live), false)
})
