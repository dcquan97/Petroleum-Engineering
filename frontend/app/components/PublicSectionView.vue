<script setup lang="ts">
import type { ListResult } from '#shared/public-content'
import type { PageText } from '#shared/visual-page'
import type { WebsiteDraft } from '#shared/website'
import { postPath, publicPaths } from '~~/lib/site-routes'
import { careerExamples, learningExamples, programmeProfile } from '~/utils/education-profile'
import { academicNames } from '~/utils/academic-copy'
import { alumniMilestones } from '~/utils/alumni-profile'
import { industryMilestones, honeywellScholarshipSource } from '~/utils/industry-profile'
import { contactOffice, publicUi, sectionIntro, sections } from '~/utils/public-copy'
import { achpeResearchers } from '~/utils/people-profile'
import { achpeUniversityProfile, programmeAssurance, researchProfile } from '~/utils/research-profile'

const props = defineProps<{
  section: keyof typeof sections
  page: PageText | null
  website: WebsiteDraft | null
  listing?: ListResult
  preview?: boolean
}>()
const section = computed(() => sections[props.section])
const contact = computed(() => props.section === 'contact' ? props.website : null)
const intro = computed(() => sectionIntro(props.section, props.page, props.website))
</script>

<template>
  <div>
    <section class="site-container site-body" :class="{ 'narrow-container': props.section === 'contact' }">
      <div>
        <h1>{{ intro.title }}</h1>
        <p>{{ intro.description }}</p>
      </div>
    </section>

    <div class="site-container space-y-6 pb-10" :class="{ 'narrow-container': props.section === 'contact' }">
      <section v-if="props.section === 'about'" class="site-card space-y-3" aria-label="Programme quality assurance">
        <h2>Programme quality assurance</h2>
        <p>
          DUT’s 2025 annual report lists a previous {{ programmeAssurance.previousFramework }} quality assurance period for
          Petroleum Engineering (programme code {{ programmeAssurance.programmeCode }}), from
          <time :datetime="programmeAssurance.startDate">{{ programmeAssurance.startLabel }}</time> to
          <time :datetime="programmeAssurance.endDate">{{ programmeAssurance.endLabel }}</time>.
          This historical record does not establish current accreditation or renewal.
        </p>
        <PublicLink :preview="preview" external :to="programmeAssurance.source" class="site-text-link inline-flex min-h-11 items-center">
          {{ programmeAssurance.sourceLabel }}
        </PublicLink>
      </section>
      <template v-if="props.section === 'programme'">
        <section class="site-card space-y-3" aria-labelledby="official-programme">
          <p class="text-sm font-semibold">DUT programme · {{ programmeProfile.code }}</p>
          <h2 id="official-programme">{{ programmeProfile.name }}</h2>
          <p lang="vi">{{ programmeProfile.vietnameseName }}</p>
          <p>Petroleum Engineering is the name of this site. Use the programme name and code above when consulting university documents.</p>
          <div class="flex flex-wrap gap-x-5">
            <PublicLink :preview="preview" external :to="programmeProfile.brochure" class="site-text-link inline-flex min-h-11 items-center">
              Read the DUT programme brochure (PDF, Vietnamese)
            </PublicLink>
            <PublicLink :preview="preview" external :to="programmeProfile.outcomes" class="site-text-link inline-flex min-h-11 items-center">
              Read the DUT learning outcomes reference (2020 PDF, Vietnamese)
            </PublicLink>
            <PublicLink :preview="preview" :to="publicPaths.study" class="site-text-link inline-flex min-h-11 items-center">
              Explore admissions and careers
            </PublicLink>
          </div>
        </section>
        <section class="space-y-3" aria-labelledby="programme-learning">
          <h2 id="programme-learning">What you can learn</h2>
          <ul class="site-grid">
            <li v-for="example in learningExamples" :key="example.title" class="site-card space-y-2">
              <h3>{{ example.title }}</h3>
              <p>{{ example.description }}</p>
            </li>
          </ul>
          <p>The examples draw on DUT’s programme brochure and its 2021 engineering curriculum (Decision {{ programmeProfile.curriculumDecision }}). Confirm which curriculum applies to your intake with DUT.</p>
          <PublicLink :preview="preview" external :to="programmeProfile.curriculum" class="site-text-link inline-flex min-h-11 items-center">
            Read the 2021 engineering curriculum (PDF, Vietnamese)
          </PublicLink>
        </section>
      </template>
      <section v-if="props.section === 'contact'" class="site-card space-y-4" aria-label="Faculty contact details">
        <h2>{{ contactOffice.title }}</h2>
        <PublicLink :preview="preview" external :to="`mailto:${contactOffice.email}`" class="site-text-link inline-flex min-h-11 items-center">
          {{ contactOffice.email }}
        </PublicLink>
        <address class="not-italic">
          <p>{{ contactOffice.institution }}</p>
          <p>{{ contactOffice.streetAddress }}</p>
          <p>{{ contactOffice.cityAddress }}</p>
        </address>
        <p class="site-note">{{ contactOffice.formNotice }}</p>
        <PublicLink :preview="preview" external :to="contactOffice.directory" class="site-text-link inline-flex min-h-11 items-center">
          View the DUT directory
        </PublicLink>
      </section>
      <p v-if="page?.visualLayout && contact?.contact_text">{{ contact.contact_text }}</p>
      <PublicLink v-if="contact?.contact_url" :preview="preview" external :to="contact.contact_url" class="site-text-link inline-flex min-h-11 items-center">
        {{ publicUi.contactLink }}
      </PublicLink>
      <article v-if="page && (!page.visualLayout || (page.visualLayout.bodyVisible && page.paragraphs.length))" class="site-card mb-6 space-y-4">
        <template v-if="!page.visualLayout"><h2>{{ page.title }}</h2><p>{{ page.summary }}</p></template>
        <p v-for="(paragraph, index) in page.paragraphs" :key="index">{{ paragraph }}</p>
      </article>
      <template v-if="props.section === 'study'">
        <section class="site-card space-y-3" aria-labelledby="study-admissions">
          <h2 id="study-admissions">How to apply</h2>
          <p>Search the DUT admissions catalogue for <span lang="vi">{{ programmeProfile.vietnameseName }}</span> ({{ programmeProfile.code }}). Use the university’s notice for your intake to confirm entry requirements, deadlines and application instructions.</p>
          <div class="flex flex-wrap gap-x-5">
            <PublicLink :preview="preview" external :to="programmeProfile.admissions" class="site-text-link inline-flex min-h-11 items-center">
              Open the official DUT admissions catalogue
            </PublicLink>
            <PublicLink :preview="preview" :to="publicPaths.programme" class="site-text-link inline-flex min-h-11 items-center">
              View the programme and curriculum documents
            </PublicLink>
            <PublicLink :preview="preview" :to="publicPaths.contact" class="site-text-link inline-flex min-h-11 items-center">
              Contact the Faculty Office
            </PublicLink>
          </div>
        </section>
        <section class="space-y-3" aria-labelledby="study-careers">
          <h2 id="study-careers">Career settings to explore</h2>
          <p>The DUT programme brochure identifies sectors graduates can explore. These are examples, not placement guarantees.</p>
          <ul class="site-grid">
            <li v-for="example in careerExamples" :key="example.title" class="site-card space-y-2">
              <h3>{{ example.title }}</h3>
              <p>{{ example.description }}</p>
            </li>
          </ul>
          <PublicLink :preview="preview" external :to="programmeProfile.careersGuide" class="site-text-link inline-flex min-h-11 items-center">
            Read the DUT guide to its careers portal
          </PublicLink>
        </section>
      </template>
      <template v-if="props.section === 'global'">
        <section class="space-y-4" aria-labelledby="industry-milestones">
          <h2 id="industry-milestones">Selected industry and university engagements</h2>
          <p>These dated examples are not current listings for scholarships, placements or exchanges.</p>
          <ul class="site-grid">
            <li v-for="milestone in industryMilestones" :key="milestone.source" class="site-card min-w-0 space-y-3">
              <p class="text-sm font-semibold">
                {{ milestone.category }} · <time :datetime="milestone.date">{{ milestone.dateLabel }}</time>
              </p>
              <h3>{{ milestone.title }}</h3>
              <p>{{ milestone.description }}</p>
              <PublicLink :preview="preview" external :to="milestone.source" class="site-text-link inline-flex min-h-11 items-center">
                {{ milestone.sourceLabel }}
              </PublicLink>
            </li>
          </ul>
        </section>
        <section class="site-card space-y-3" aria-labelledby="industry-collaborate">
          <h2 id="industry-collaborate">Start a conversation</h2>
          <p>Contact the Faculty Office to propose a research project, a technical talk or a supervised placement. Include your organisation, the scope and the dates you have in mind.</p>
          <PublicLink :preview="preview" :to="publicPaths.contact" class="site-text-link inline-flex min-h-11 items-center">
            Contact the Faculty Office
          </PublicLink>
        </section>
      </template>
      <ul v-if="section.topics" class="site-grid">
        <li v-for="topic in section.topics" :key="topic.title" class="site-card">
          <h2>{{ topic.title }}</h2>
          <p>{{ topic.description }}</p>
        </li>
      </ul>

      <template v-if="props.section === 'alumni'">
        <section class="space-y-4" aria-labelledby="alumni-milestones">
          <h2 id="alumni-milestones">Student and alumni milestones</h2>
          <ul class="site-grid">
            <li v-for="milestone in alumniMilestones" :key="milestone.source" class="site-card min-w-0 space-y-3">
              <p class="text-sm font-semibold">
                {{ milestone.category }} · <time :datetime="milestone.date">{{ milestone.dateLabel }}</time>
              </p>
              <h3>{{ milestone.title }}</h3>
              <p>{{ milestone.description }}</p>
              <PublicLink :preview="preview" external :to="milestone.source" class="site-text-link inline-flex min-h-11 items-center">
                {{ milestone.sourceLabel }}
              </PublicLink>
            </li>
          </ul>
        </section>
        <section class="site-card space-y-3" aria-labelledby="alumni-connect">
          <h2 id="alumni-connect">Get involved</h2>
          <p>Ask the Faculty Office about current student activities or how to reconnect with the programme as a graduate.</p>
          <PublicLink :preview="preview" :to="publicPaths.contact" class="site-text-link inline-flex min-h-11 items-center">
            Contact the Faculty Office
          </PublicLink>
        </section>
      </template>

      <template v-if="props.section === 'people'">
        <section class="space-y-4" aria-labelledby="people-achpe">
          <h2 id="people-achpe">Selected ACHPE research profiles</h2>
          <p>The University of Danang profiles these researchers in its Advanced Catalysis and Hydrogen Process Engineering (ACHPE) group feature. This selection is not a department directory.</p>
          <ul class="grid gap-4 sm:grid-cols-2">
            <li v-for="researcher in achpeResearchers" :key="researcher.orcid" class="site-card min-w-0 space-y-2">
              <h3>{{ researcher.name }}</h3>
              <p>{{ researcher.focus }}</p>
              <PublicLink
                :preview="preview" external :to="researcher.orcid" :aria-label="`View ORCID profile for ${researcher.name}`"
                class="site-text-link inline-flex min-h-11 items-center"
              >
                View ORCID profile
              </PublicLink>
            </li>
          </ul>
          <PublicLink :preview="preview" external :to="achpeUniversityProfile" class="site-text-link inline-flex min-h-11 items-center">
            Read the university’s ACHPE profile
          </PublicLink>
        </section>
        <section class="site-card space-y-3" aria-labelledby="people-contact">
          <h2 id="people-contact">Programme and research enquiries</h2>
          <p>Contact the Faculty Office for programme enquiries or to get in touch with a research team.</p>
          <PublicLink :preview="preview" :to="publicPaths.contact" class="site-text-link inline-flex min-h-11 items-center">
            Contact the Faculty Office
          </PublicLink>
        </section>
      </template>

      <section v-if="props.section === 'research'" class="space-y-4" aria-label="Selected research">
        <h2>Selected research</h2>
        <ul class="grid gap-4 md:grid-cols-2">
          <li v-for="entry in researchProfile" :key="entry.source" class="site-card min-w-0 space-y-3">
            <p class="text-sm font-semibold">{{ entry.kind }} · {{ entry.detail }}</p>
            <h3>{{ entry.title }}</h3>
            <p>{{ entry.description }}</p>
            <div class="flex flex-wrap gap-x-4">
              <PublicLink :preview="preview" external :to="entry.source" class="site-text-link inline-flex min-h-11 items-center">
                {{ entry.sourceLabel }}
              </PublicLink>
              <PublicLink
                v-if="'supportingSource' in entry" :preview="preview" external :to="entry.supportingSource"
                class="site-text-link inline-flex min-h-11 items-center">{{ entry.supportingSourceLabel }}</PublicLink>
            </div>
          </li>
        </ul>
      </section>
      <template v-if="props.section === 'impact'">
        <section class="space-y-4" aria-labelledby="impact-evidence">
          <h2 id="impact-evidence">Evidence and reporting</h2>
          <p>These sources document specific activities. They are not a programme-wide ranking, employment rate or assessment of current accreditation.</p>
          <ul class="grid gap-4 md:grid-cols-2">
            <li class="site-card min-w-0 space-y-3">
              <p class="text-sm font-semibold">Quality assurance · 2018–2023</p>
              <h3>Historical AUN-QA record</h3>
              <p>DUT’s annual report lists a completed assessment period for programme {{ programmeAssurance.programmeCode }}. It does not establish renewal or current accreditation.</p>
              <PublicLink :preview="preview" external :to="programmeAssurance.source" class="site-text-link inline-flex min-h-11 items-center">
                Read the DUT Annual Report (PDF, Vietnamese)
              </PublicLink>
            </li>
            <li class="site-card min-w-0 space-y-3">
              <p class="text-sm font-semibold">Student support · <time datetime="2025-02-25">25 February 2025</time></p>
              <h3>Three scholarships awarded at one event</h3>
              <p>DUT reported three Honeywell UOP scholarship recipients from the programme. This is a count for that event, not a total across cohorts or years.</p>
              <PublicLink :preview="preview" external :to="honeywellScholarshipSource" class="site-text-link inline-flex min-h-11 items-center">
                Read the DUT scholarship report
              </PublicLink>
            </li>
          </ul>
          <PublicLink :preview="preview" :to="publicPaths.contact" class="site-text-link inline-flex min-h-11 items-center">
            Ask the Faculty Office about further evidence
          </PublicLink>
        </section>
      </template>
      <template v-if="section.collection">
        <ResearchEvidence
          v-if="props.section === 'research' && listing?.state === 'ready' && listing.records.length"
          :preview="preview" :records="listing.records" />
        <ul v-if="props.section === 'impact' && listing?.state === 'ready'" class="site-ledger" aria-label="Reviewed impact indicators">
          <li v-for="record in listing.records" :key="record.slug">
            <strong>{{ record.title }}</strong><span>{{ record.academic?.detail }} · {{ record.summary }}</span>
            <span v-if="record.academic">
              Reviewed <time :datetime="record.academic.reviewedAt">{{ record.academic.reviewedAt.slice(0, 10) }}</time>
              <PublicLink :preview="preview" external v-if="record.sourceUrl" :to="record.sourceUrl" class="site-text-link block">{{ record.academic.evidenceSource }}</PublicLink>
            </span>
          </li>
        </ul>
        <ul v-else-if="props.section !== 'research' && listing?.state === 'ready'" class="site-grid">
          <li v-for="record in listing.records" :key="`${record.academic?.kind ?? 'general'}:${record.slug}`" class="site-card">
            <p v-if="record.academic" class="text-sm font-semibold">{{ academicNames[record.academic.kind] }}</p>
            <p v-else-if="section.collection === 'news'"><time :datetime="record.publishedAt">{{ record.publishedAt.slice(0, 10) }}</time></p>
            <h2>
              <PublicLink :preview="preview" v-if="section.collection === 'news'" :to="postPath(record.slug) ?? publicPaths.news" class="site-text-link">
                {{ record.title }}
              </PublicLink>
              <template v-else>{{ record.title }}</template>
            </h2>
            <p v-if="record.academic?.detail" class="font-medium">{{ record.academic.detail }}</p>
            <p>{{ record.summary }}</p>
            <details v-if="record.academic && record.paragraphs.length" class="mt-3">
              <summary class="min-h-11 cursor-pointer py-2 font-semibold">{{ publicUi.academicDetails }}</summary>
              <p v-for="(paragraph, index) in record.paragraphs" :key="index">{{ paragraph }}</p>
            </details>
            <p v-if="record.academic" class="text-sm">
              {{ publicUi.evidenceReviewed }} <time :datetime="record.academic.reviewedAt">{{ record.academic.reviewedAt.slice(0, 10) }}</time>
            </p>
            <PublicLink :preview="preview" external v-if="record.sourceUrl" :to="record.sourceUrl" class="site-text-link mt-4 inline-block">
              {{ record.academic?.evidenceSource ?? publicUi.source }}
            </PublicLink>
          </li>
        </ul>
        <p v-if="listing?.state !== 'ready' && ((props.section !== 'research' && props.section !== 'programme' && props.section !== 'alumni' && props.section !== 'global' && props.section !== 'people' && props.section !== 'impact') || listing?.state === 'unavailable')" class="site-note">
          {{ listing?.state === 'unavailable' ? publicUi.unavailable : section.empty }}
        </p>
      </template>
    </div>
  </div>
</template>
