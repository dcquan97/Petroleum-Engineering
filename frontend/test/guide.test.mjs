import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { guideTopics, guidePath, legacyGuidePath, legacyGuideRoute } from '../shared/guide.ts'
test('Only the two editorial tasks have guide tabs; both have protected pages', () => {
  assert.deepEqual(guideTopics.map(t=>t.label), ['Chỉnh sửa trang','Viết và đăng bài'])
  for (const t of guideTopics) {
    const source=readFileSync(new URL('../app/pages/admin/guide/'+t.slug+'.vue', import.meta.url),'utf8')
    assert.match(source, /middleware: 'admin-auth'/)
    assert.match(source, /canPublish\(identity\?\.role\)/)
    assert.ok(source.includes('<h2 ') && source.includes('AdminGuideIllustration'))
  }
})
test('Existing bookmarks and fragments resolve only to the two approved guides', () => {
  for (const slug of ['phien','tong-quan','phien-ban','hoc-thuat','website','quan-ly-trang']) assert.equal(legacyGuidePath('#'+slug),guidePath('quan-ly-trang'))
  for (const slug of ['noi-dung','soan-thao','thu-vien','ban-nhap','xuat-ban','bat-dau-tin-tuc']) assert.equal(legacyGuidePath('#'+slug),guidePath('dang-bai'))
  for(const slug of ['','#../../admin/website','#constructor','#https://other.invalid']) assert.equal(legacyGuidePath(slug),undefined)
})

test('Legacy path lookup shares the fragment mapping but excludes fragment-only aliases', () => {
  for (const slug of ['phien', 'tong-quan', 'phien-ban', 'hoc-thuat', 'website', 'noi-dung', 'soan-thao', 'thu-vien', 'ban-nhap', 'xuat-ban']) {
    assert.equal(legacyGuideRoute(slug), legacyGuidePath('#' + slug))
  }
  for (const slug of [null, ['phien'], 'constructor', 'unknown', 'bat-dau-tin-tuc', 'quan-ly-trang', 'dang-bai']) {
    assert.equal(legacyGuideRoute(slug), undefined)
  }
})
