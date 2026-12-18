import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { guideTopics, guidePath, legacyGuidePath, visibleGuideTopics } from '../shared/guide.ts'
test('Each guide topic has a standalone protected page and a unique URL', () => {
  assert.equal(guideTopics.length, 12)
  assert.equal(new Set(guideTopics.map(t => guidePath(t.slug))).size, guideTopics.length)
  for (const { slug } of guideTopics) {
    const source = readFileSync(new URL('../app/pages/admin/guide/' + (slug || 'index') + '.vue', import.meta.url), 'utf8')
    assert.match(source, /middleware: 'admin-auth'/)
    assert.match(source, /<h2[ >]/)
  }
})
test('Legacy bookmarks resolve only to known guide pages, within role', () => {
  assert.equal(legacyGuidePath('#bat-dau-tin-tuc', 'editor'), '/admin/guide')
  assert.equal(legacyGuidePath('#thu-vien', 'editor'), '/admin/guide/thu-vien')
  assert.equal(legacyGuidePath('#website', 'editor'), '/admin/guide')
  assert.equal(legacyGuidePath('#website', 'site_admin'), '/admin/guide/website')
  assert.equal(legacyGuidePath('#../../admin/website', 'site_admin'), undefined)
  for (const role of [undefined, 'editor', 'publisher']) {
    assert.ok(!visibleGuideTopics(role).some(t => t.slug === 'website'))
  }
  assert.equal(visibleGuideTopics('site_admin').length, guideTopics.length)
})
