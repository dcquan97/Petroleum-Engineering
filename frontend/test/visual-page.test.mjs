import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultLayout, defaultPageFields } from '../app/utils/visual-page-copy.ts'
import { adminPath } from '../server/utils/admin-boundary.ts'
import { loadPublicPost } from '../server/utils/published-gateway.ts'
import { publicPages } from '../lib/site-routes.ts'
import { pageParagraphs, parseVisualLayout, validPageText, visualTarget } from '../lib/visual-page.ts'

test('the legacy shared visual schema exposes types only', async () => {
  assert.deepEqual(Object.keys(await import('../shared/visual-page.ts')), [])
})

test('the registry has eleven fixed paths with editable default text and bounded schemas', () => {
  assert.equal(publicPages.length, 11)
  assert.equal(adminPath('pages', 'GET'), '/api/v1/admin/pages')
  for (const slug of publicPages) {
    assert.ok(validPageText(defaultPageFields(slug)))
    assert.deepEqual(parseVisualLayout(defaultLayout(slug), slug), defaultLayout(slug))
    assert.equal(adminPath(`pages/${slug}`, 'GET'), `/api/v1/admin/pages/${slug}`)
    assert.equal(adminPath(`pages/${slug}/recover`, 'POST'), `/api/v1/admin/pages/${slug}/recover`)
    assert.equal(adminPath(`pages/${slug}`, 'PATCH'), undefined)
    assert.equal(adminPath(`pages/${slug}/recover`, 'GET'), undefined)
  }
  for (const path of ['pages/__proto__', 'pages/not-public', 'pages/home/../website', 'pages/home?draft=true', 'pages/home/export']) {
    assert.equal(adminPath(path, 'GET'), undefined)
  }
  assert.equal(parseVisualLayout(defaultLayout('home'), 'study'), undefined)
})

test('homepage configuration rejects unknown fields, duplicate sections, invalid links and undescribed images', () => {
  const changes = [
    home => { home.sections[0].kind = home.sections[1].kind },
    home => { home.sections[0].kind = 'rawHtml' },
    home => { home.sections[0].visible = 'true' },
    home => { home.sections[0].draft = true },
    home => { home.actions[0].target = 'javascript:alert(1)' },
    home => { home.actions[0].target = '//example.test' },
    home => { home.actions[0].target = '/admin' },
    home => { home.actions[0].target = 'https://user@example.test' },
    home => { home.heroImage = '00000000-0000-4000-8000-000000000000' },
    home => { home.heroImage = 'https://example.test/image.png' },
    home => { home.cards[0].description = 'A'.repeat(351) },
    home => { home.cards.push(home.cards[0]) },
    home => { home.markup = '<h1>uncontrolled</h1>' },
  ]
  for (const change of changes) {
    const layout = defaultLayout('home')
    change(layout.home)
    assert.equal(parseVisualLayout(layout, 'home'), undefined)
  }

  const layout = defaultLayout('home')
  assert.deepEqual(layout.home.actions, [
    { label: 'View programme', target: '/programme' },
    { label: 'Contact us', target: '/contact' },
  ])
  layout.home.sections.reverse()
  layout.home.sections[0].visible = false
  layout.home.heroImage = '00000000-0000-4000-8000-000000000000'
  layout.home.heroAlt = 'Illustrative PNG'
  assert.deepEqual(parseVisualLayout(layout, 'home'), layout)
  assert.equal(visualTarget('https://example.test/path'), true)
})

test('plain text is split consistently without evaluating markup', () => {
  assert.deepEqual(pageParagraphs(' First\r\n \r\n<script>plain text</script>\n\nLast '),
    ['First', '<script>plain text</script>', 'Last'])
  assert.equal(validPageText({ title: 'Title', summary: '', body: 'a'.repeat(3001) }), false)
  assert.equal(validPageText({ title: 'Title', summary: '', body: 'x\n\n'.repeat(31) }), false)
  assert.equal(validPageText({ title: ' ', summary: '', body: '' }), false)
})

test('public gateway only projects valid visual layouts for published fixed pages', async () => {
  const date = '2020-01-01T00:00:00.000Z'
  const layout = defaultLayout('home')
  let record = { slug: 'home', title: 'Published title', summary: 'Approved copy', paragraphs: [], status: 'published',
    verificationStatus: 'approved', publishedAt: date, reviewedAt: date, visualLayout: layout, draft: 'private' }
  const config = { enabled: true, origin: 'https://upstream.example.test', fetcher: async () => Response.json({ record }) }
  const published = await loadPublicPost(config, 'home', 'pages')
  assert.deepEqual(published.record.visualLayout, layout)
  assert.equal('draft' in published.record, false)
  assert.equal((await loadPublicPost(config, 'home', 'news')).record.visualLayout, undefined)
  record = { ...record, visualLayout: { ...layout, script: 'unapproved' } }
  assert.equal((await loadPublicPost(config, 'home', 'pages')).record.visualLayout, undefined)
  record = { ...record, status: 'draft' }
  assert.deepEqual(await loadPublicPost(config, 'home', 'pages'), { state: 'missing' })
})
