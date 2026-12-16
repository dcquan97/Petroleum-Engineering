import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articleFromPlainText, articlePlainText, articleSlug, articleWordCount, parseArticleDocument } from '../lib/article-document.ts'
import { parsePublishedList, parsePublishedPost } from '../shared/public-content.ts'

const document = (...content) => ({ version: 1, doc: { type: 'doc', content } })
const paragraph = (text, marks) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(marks ? { marks } : {}) }] })

test('converts legacy text byte for byte, including markup and mixed line endings', () => {
  const body = '\t Tiếng Việt\r\nDòng hai\n\n\n  <img src="https://tracker.example.test/pixel">\n\n  '
  const article = articleFromPlainText(body)
  assert.equal(articlePlainText(article), body)
  assert.deepEqual(parseArticleDocument(article), { document: article, body })
  assert.equal(articleSlug('  Đề tài: Dầu khí ở Việt Nam!  '), 'de-tai-dau-khi-o-viet-nam')
  assert.equal(articleSlug('a'.repeat(99) + ' x'), 'a'.repeat(99))
  assert.equal(articleWordCount('Dầu khí 2026!'), 3)
})

test('accepts semantic formatting and an ordered list', () => {
  const article = document(
    { type: 'heading', attrs: { level: 4 }, content: [{ type: 'text', text: 'Heading' }] },
    {
      type: 'orderedList', attrs: { start: 3 }, content: [{
        type: 'listItem', content: [paragraph('A source', [
          { type: 'bold' }, { type: 'italic' }, { type: 'underline' },
          { type: 'link', attrs: { href: 'https://source.example.test/a?b=1&c=2' } },
        ])],
      }],
    },
  )
  assert.deepEqual(parseArticleDocument(article), { document: article, body: 'Heading\n\nA source' })
})

test('rejects hostile markup, unsafe links, unexpected attrs and excessive structure', () => {
  for (const href of ['http://example.test', 'javascript:alert(1)', 'data:text/html,hi', '//example.test',
    'https://evil@trusted.test', 'https://example.test\\x', 'https://example.test:0', 'https://example.test/%']) {
    assert.equal(parseArticleDocument(document(paragraph('link', [{ type: 'link', attrs: { href } }]))), undefined, href)
  }
  for (const node of [
    { type: 'image', attrs: { src: 'https://tracker.example.test/pixel' } },
    { type: 'image', attrs: { mediaId: 74 } },
    { type: 'paragraph', attrs: { style: 'display:none' } }, { type: 'heading', attrs: { level: 1 } },
    { type: 'paragraph', content: [null] }, { type: 'bulletList', content: [paragraph('Invalid parent')] },
    paragraph('link', [{ type: 'link', attrs: { href: 'https://example.test', target: '_blank' } }]),
    paragraph('duplicate', [{ type: 'bold' }, { type: 'bold' }]), paragraph('bad\0text'),
  ]) assert.equal(parseArticleDocument(document(node)), undefined)
  assert.equal(parseArticleDocument(document(...Array.from({ length: 31 }, () => paragraph('x')))), undefined)
  assert.equal(parseArticleDocument(document(...Array.from({ length: 600 }, () => ({ type: 'paragraph' })))), undefined)
  assert.equal(parseArticleDocument(document(...Array.from({ length: 6 }, () => paragraph('<'.repeat(3000))))), undefined)
  let nested = paragraph('nested')
  for (let i = 0; i < 6; i++) nested = { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('item'), nested] }] }
  assert.equal(parseArticleDocument(document(nested)), undefined)
})

test('published article detail parses rich snapshots only and preserves the legacy fallback', () => {
  const articleDocument = articleFromPlainText('Original <img> text')
  const record = {
    slug: 'article', title: 'Article', summary: 'Summary', paragraphs: ['Original <img> text'], articleDocument,
    status: 'published', verificationStatus: 'approved',
    publishedAt: '2025-12-03T09:00:00Z', reviewedAt: '2025-12-03T09:00:00Z',
  }
  assert.deepEqual(parsePublishedPost({ record }, record.slug).articleDocument, articleDocument)
  assert.equal(parsePublishedList({ records: [record] })[0].articleDocument, undefined)
  const mismatched = parsePublishedPost({ record: { ...record, paragraphs: ['Different snapshot'] } }, record.slug)
  assert.equal(mismatched.articleDocument, undefined)
  assert.deepEqual(mismatched.paragraphs, ['Different snapshot'])
  assert.equal(parsePublishedPost({ record: { ...record, status: 'draft' } }, record.slug), undefined)
  for (const fallback of [undefined, { version: 2 }, document({ type: 'image', attrs: { mediaId: 5 } })]) {
    const parsed = parsePublishedPost({ record: { ...record, articleDocument: fallback } }, record.slug)
    assert.equal(parsed.articleDocument, undefined)
    assert.deepEqual(parsed.paragraphs, record.paragraphs)
  }
})

const imageAttrs = { key: '11111111-1111-4111-8111-111111111111', alt: 'Ảnh minh họa', caption: 'Chú thích' }
const inlineImage = { type: 'articleImage', attrs: imageAttrs }
const v2 = {
  ...document(paragraph('Before'), inlineImage, paragraph('After')), version: 2,
  cover: imageAttrs, seo: { title: 'Tiêu đề riêng', description: 'Mô tả riêng' },
}

test('article v2 accepts only bounded structured same-site media references and SEO', () => {
  assert.deepEqual(parseArticleDocument(v2), { document: v2, body: 'Before\n\nAfter' })
  assert.equal(articlePlainText(v2), 'Before\n\nAfter')
  assert.equal(parseArticleDocument(document(inlineImage)), undefined)
  for (const override of [{ alt: ' ' }, { alt: 'a'.repeat(181) }, { caption: 'x'.repeat(301) }, { caption: '<img>' },
    { src: '/api/v1/public/media/1' }, { key: 'https://example.test/pixel' }, { id: 99 }]) {
    const attrs = { ...imageAttrs, ...override }
    assert.equal(parseArticleDocument({ ...v2, cover: attrs }), undefined)
    assert.equal(parseArticleDocument({ ...document({ ...inlineImage, attrs }), version: 2 }), undefined)
  }
  for (const seo of [null, { title: 'a'.repeat(71), description: '' }, { title: '', description: 'x\u0085y' },
    { title: '', description: '<script>' }, { ...v2.seo, url: '/news' }]) {
    assert.equal(parseArticleDocument({ ...v2, seo }), undefined)
  }
  const list = { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('List'), inlineImage] }] }
  assert.equal(parseArticleDocument({ ...document(list), version: 2 }), undefined)
  assert.equal(parseArticleDocument({ ...v2, ...document(...Array(12).fill(inlineImage)), version: 2 }), undefined)
})

test('public post projects validated v2 detail, dropping forged references and excluding them from lists', () => {
  const record = {
    slug: 'media-article', title: 'Article', summary: 'Summary', paragraphs: ['Before', 'After'], articleDocument: v2,
    status: 'published', verificationStatus: 'approved',
    publishedAt: '2025-12-03T09:00:00Z', reviewedAt: '2025-12-03T09:00:00Z',
  }
  assert.deepEqual(parsePublishedPost({ record }, record.slug).articleDocument, v2)
  assert.equal(parsePublishedList({ records: [record] })[0].articleDocument, undefined)
  const malicious = { ...record, articleDocument: { ...v2, cover: { ...imageAttrs, key: '../admin/media/1/file' } } }
  const parsed = parsePublishedPost({ record: malicious }, record.slug)
  assert.equal(parsed.articleDocument, undefined)
  assert.deepEqual(parsed.paragraphs, record.paragraphs)
})
