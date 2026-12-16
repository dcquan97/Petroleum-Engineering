import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articlePreviewParagraphs } from '../lib/article-preview.ts'
import { parsePublishedPost } from '../shared/public-content.ts'

test('preview normalizes text to the same paragraphs as a legacy published post', () => {
  const paragraphs = ['First line\r\nSecond line', 'Đoạn thứ hai', '<img src="https://example.test/image.png">']
  const body = ` \t${paragraphs[0]} \r\n\t\r\n  ${paragraphs[1]}\n\u00a0\n \n\n ${paragraphs[2]} \r\n `
  const record = {
    slug: 'old-post', title: 'Old post', summary: 'Plain text summary', paragraphs,
    status: 'published', verificationStatus: 'approved',
    publishedAt: '2025-12-03T09:00:00Z', reviewedAt: '2025-12-03T09:00:00Z',
  }
  const published = parsePublishedPost({ record }, record.slug)
  assert.ok(published)
  assert.deepEqual(articlePreviewParagraphs(body), published.paragraphs)
  assert.deepEqual(articlePreviewParagraphs(' \t\n\u00a0\n '), [])
  assert.deepEqual(articlePreviewParagraphs('\u00a0title \u2028'), ['\u00a0title \u2028'])
})

test('preview retains content even when a draft exceeds publication paragraph limits', () => {
  const paragraphs = [...Array.from({ length: 30 }, (_, index) => `Paragraph ${index + 1}`), 'x'.repeat(3001)]
  assert.deepEqual(articlePreviewParagraphs(paragraphs.join('\n\n')), paragraphs)
})
