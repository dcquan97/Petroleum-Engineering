import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { achpeUniversityProfile, programmeAssurance, researchProfile } from '../app/utils/research-profile.ts'
import { careerExamples, learningExamples, programmeProfile } from '../app/utils/education-profile.ts'
import { alumniMilestones } from '../app/utils/alumni-profile.ts'
import { industryMilestones } from '../app/utils/industry-profile.ts'
import { achpeResearchers } from '../app/utils/people-profile.ts'
import { contactOffice, homeCopy, sections } from '../app/utils/public-copy.ts'
import { canonicalUrl, siteSeo, sitemapXml } from '../shared/site-seo.ts'
import { legacyDestination, postPath, publicPaths } from '../shared/site-routes.ts'

test('every public route has a Nuxt page, English copy and a matching legacy route', () => {
  assert.equal(Object.keys(publicPaths).length, 11)
  for (const [key, path] of Object.entries(publicPaths)) {
    assert.equal(legacyDestination(`#${path}`), path)
    const page = key === 'home' ? 'index.vue' : key === 'news' ? 'news/index.vue' : `${key}.vue`
    const source = readFileSync(new URL(`../app/pages/${page}`, import.meta.url), 'utf8')
    if (key === 'home') {
      assert.match(source, /usePublicSeo/)
      assert.ok(homeCopy.description)
    } else {
      assert.ok(source.includes(`section="${key}"`))
      assert.ok(sections[key].title && sections[key].description)
      if (sections[key].collection) assert.match(sections[key].empty, /published/i)
    }
  }
  assert.equal(legacyDestination('#/admin'), '/admin')
  assert.equal(legacyDestination('#/post-legacy-id'), '/news/legacy-id')
  assert.equal(postPath('legacy-id'), '/news/legacy-id')
  assert.equal(postPath('legacy/id'), undefined)
  assert.match(readFileSync(new URL('../app/pages/news/[slug].vue', import.meta.url), 'utf8'), /noindex: !record.value/)
  for (const hash of ['#main-content', '#//example.test', '#/post-../admin', '#/post-a%2Fb', '#/contact?redirect=/admin']) {
    assert.equal(legacyDestination(hash), undefined)
  }
})

test('indexing requires an explicit flag and HTTPS origin; sitemap excludes private routes', () => {
  const origin = 'https://site.example.test'
  assert.deepEqual(siteSeo('', true), { origin: undefined, indexable: false })
  assert.deepEqual(siteSeo(origin, false), { origin, indexable: false })
  assert.deepEqual(siteSeo(origin, 'true'), { origin, indexable: true })
  assert.deepEqual(siteSeo(origin, 'true', true), { origin, indexable: false })
  for (const invalid of ['http://site.example.test', `${origin}/path`, `${origin}/?query=1`, 'https://name@site.example.test']) {
    assert.equal(siteSeo(invalid, true).indexable, false)
  }

  assert.equal(canonicalUrl(origin, '/programme'), `${origin}/programme`)
  assert.equal(canonicalUrl(undefined, '/programme'), undefined)
  assert.equal(canonicalUrl(origin, '//example.test'), undefined)
  assert.equal(canonicalUrl(origin, '/news?draft=true'), undefined)
  const map = sitemapXml(origin, ['reviewed-record', '/admin', 'reviewed-record'])
  assert.equal((map.match(/<loc>/g) ?? []).length, 12)
  assert.ok(map.includes(`${origin}/news/reviewed-record`))
  assert.doesNotMatch(map, /\/admin|\/status/)
})

test('Vue public surfaces render text via interpolation and provide an unavailable state', () => {
  for (const relative of ['../app/pages', '../app/components', '../app/layouts']) {
    const base = new URL(`${relative}/`, import.meta.url)
    for (const name of readdirSync(base, { recursive: true })) {
      if (name.endsWith('.vue')) {
        assert.doesNotMatch(readFileSync(new URL(name, base), 'utf8'), /\bv-html\b|\.innerHTML\b/)
      }
    }
  }
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /listing\?\.state === 'unavailable' \? publicUi\.unavailable : section\.empty/)
  assert.equal(sections.contact.collection, undefined)
  assert.match(sections.contact.description, /Faculty Office/)
})

test('contact provides a verified institutional email, physical address and no unserved form', () => {
  assert.equal(contactOffice.email, 'k.hmts@dut.udn.vn')
  assert.equal(contactOffice.directory, 'https://dut.udn.vn/Tintuc/Gioithieu/id/146')
  assert.match(contactOffice.streetAddress, /^54 Nguyễn Lương Bằng/)
  assert.match(contactOffice.formNotice, /does not have a contact form/)
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /mailto:/)
  assert.match(section, /<address /)
  assert.doesNotMatch(section, /<form\b/)
})


test('research links identify a publication and a group without ranking claims', () => {
  assert.deepEqual(researchProfile.map(entry => entry.kind), ['Journal article', 'Research group'])
  assert.equal(researchProfile[0].source, 'https://doi.org/10.1016/j.fluid.2019.112343')
  assert.match(researchProfile[0].detail, /2020/)
  assert.match(researchProfile[1].source, /^https:\/\/www\.udn\.vn\//)
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /<ResearchEvidence\s+v-if="props.section === 'research' && listing\?\.state === 'ready' && listing.records.length"/)
  assert.doesNotMatch(section, /QS World University Rankings|Programme accreditation.*To be verified/)
})

test('the public quality assurance entry provides historical dates and a report source', () => {
  assert.equal(programmeAssurance.programmeCode, '7510701')
  assert.equal(programmeAssurance.startDate, '2018-05-05')
  assert.equal(programmeAssurance.endDate, '2023-05-04')
  assert.equal(new URL(programmeAssurance.source).hash, '#page=11')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /does not establish current accreditation or renewal/)
})

test('Programme distinguishes the DUT programme name and code from the site brand', () => {
  assert.equal(programmeProfile.name, 'Oil and Gas Process Engineering Technology')
  assert.equal(programmeProfile.code, '7510701')
  assert.equal(programmeProfile.curriculumDecision, '2067/QĐ-ĐHBK')
  assert.equal(learningExamples.length, 3)
  assert.equal(new URL(programmeProfile.brochure).hostname, 'tuyensinh.dut.udn.vn')
  assert.equal(new URL(programmeProfile.curriculum).hostname, 'dut.udn.vn')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /2021 engineering curriculum/)
  assert.match(section, /Confirm which curriculum applies to your intake/)
  assert.match(section, /:to="publicPaths.study"/)
})

test('Study links to official admissions and job resources without a placement claim', () => {
  assert.equal(new URL(programmeProfile.admissions).hostname, 'tuyensinh.dut.udn.vn')
  assert.equal(new URL(programmeProfile.careersGuide).hostname, 'dut.udn.vn')
  assert.equal(careerExamples.length, 3)
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /university’s notice for your intake/)
  assert.match(section, /examples, not placement guarantees/)
  assert.match(section, /:to="publicPaths.programme"/)
})

test('Students & alumni milestones have dated claims and direct DUT sources', () => {
  assert.deepEqual(alumniMilestones.map(item => item.date), ['2025-05-10', '2024-06-15', '2023-07-24'])
  assert.deepEqual(alumniMilestones.map(item => new URL(item.source).pathname), [
    '/KhoaHoa/Tintuc/id/10237', '/TrangCongDoan/Tintuc/id/9421', '/TrangSinhVien/Tintuc/id/8411',
  ])
  assert.ok(alumniMilestones.every(item => new URL(item.source).origin === 'https://dut.udn.vn'))
  assert.match(alumniMilestones[0].description, /earned the right to represent Vietnam/)
  assert.match(alumniMilestones[2].description, /DUT’s 2023 report identified/)
  assert.equal(sections.alumni.collection, 'alumni')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /<time :datetime="milestone.date"/)
  assert.match(section, /Ask the Faculty Office about current student activities/)
})

test('Global & industry distinguishes talks, awards and a dated institutional agreement', () => {
  assert.deepEqual(industryMilestones.map(item => item.category), [
    'Exploratory meeting', 'Scholarships awarded', 'Agreement signed',
  ])
  assert.deepEqual(industryMilestones.map(item => item.date), ['2026-09-18', '2025-02-25', '2022-07-21'])
  assert.deepEqual(industryMilestones.map(item => new URL(item.source).pathname), [
    '/KhoaHoa/Tintuc/id/12285', '/KhoaHoa/Tintuc/id/10032', '/Phong/QML/Tintuc/id/7471',
  ])
  assert.ok(industryMilestones.every(item => new URL(item.source).origin === 'https://dut.udn.vn'))
  assert.match(industryMilestones[0].description, /explored recruitment links/)
  assert.match(industryMilestones[0].description, /PTSC Offshore Services/)
  assert.match(industryMilestones[1].description, /aim of selecting one/)
  assert.match(industryMilestones[2].description, /universities signed a memorandum/)
  assert.equal(sections.global.collection, 'global')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /not current listings for scholarships, placements or exchanges/)
})

test('People uses selected ACHPE research profiles with official ORCID identifiers', () => {
  assert.deepEqual(achpeResearchers.map(person => [person.name, new URL(person.orcid).pathname.slice(1)]), [
    ['Phan Thanh Son', '0000-0001-6505-4577'],
    ['Dinh Lam Nguyen', '0000-0001-8374-3712'],
    ['Dinh Minh Tuan Nguyen', '0000-0002-2579-5722'],
    ['Thi Thanh Xuan Nguyen', '0000-0002-0604-4720'],
  ])
  assert.ok(achpeResearchers.every(person => new URL(person.orcid).origin === 'https://orcid.org'))
  assert.equal(new URL(achpeUniversityProfile).origin, 'https://www.udn.vn')
  assert.equal(researchProfile[1].source, achpeUniversityProfile)
  assert.equal(sections.people.collection, 'people')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /This selection is not a department directory/)
  assert.match(section, /View ORCID profile for \$\{researcher.name\}/)
})

test('Data & impact separates dated evidence from programme-wide indicators', () => {
  assert.equal(sections.impact.collection, 'impact')
  const section = readFileSync(new URL('../app/components/PublicSectionView.vue', import.meta.url), 'utf8')
  assert.match(section, /not a total across cohorts or years/)
  assert.match(section, /:to="honeywellScholarshipSource"/)
  assert.match(section, /does not establish renewal or current accreditation/)
  assert.match(section, /aria-label="Reviewed impact indicators"/)
})

test('header uses the current DUT faculty name without changing programme branding', () => {
  const text = readFileSync(new URL('../app/utils/messages.ts', import.meta.url), 'utf8')
  assert.match(text, /faculty: 'Faculty of Chemistry, Environment, and Life Sciences'/)
  assert.match(text, /siteName: 'Petroleum Engineering'/)
})
