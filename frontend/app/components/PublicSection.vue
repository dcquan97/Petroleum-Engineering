<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { postPath, publicPaths } from '#shared/site-routes'
import { academicNames } from '~/utils/academic-copy'
import { publicUi, sections } from '~/utils/public-copy'

const props = defineProps<{ section: keyof typeof sections }>()
const section = sections[props.section]
const website = useState<WebsiteDraft | null>('public-website', () => null)
const contact = computed(() => props.section === 'contact' ? website.value : null)
const description = computed(() => contact.value?.contact_text
  || (contact.value?.contact_url ? publicUi.contactInformation : section.description))
const [{ data }, { data: page }] = await Promise.all([
  usePublishedList(section.collection),
  usePublishedPost(props.section, 'pages'),
])

usePublicSeo(() => ({
  title: section.title,
  description: description.value,
  path: publicPaths[props.section],
}))
</script>

<template>
  <div>
    <section class="site-hero">
      <div class="site-container py-12 sm:py-18">
        <h1>{{ section.title }}</h1>
        <p>{{ description }}</p>
      </div>
    </section>

    <div v-if="section.topics || section.collection || contact?.contact_url || page?.state === 'ready'" class="site-container site-body space-y-6">
      <a v-if="contact?.contact_url" :href="contact.contact_url" rel="noreferrer" class="site-text-link inline-flex min-h-11 items-center">
        {{ publicUi.contactLink }}
      </a>
      <article v-if="page?.state === 'ready'" class="site-card mb-6 space-y-4">
        <h2>{{ page.record.title }}</h2>
        <p>{{ page.record.summary }}</p>
        <p v-for="(paragraph, index) in page.record.paragraphs" :key="index">{{ paragraph }}</p>
      </article>
      <ul v-if="section.topics" class="site-grid">
        <li v-for="topic in section.topics" :key="topic.title" class="site-card">
          <h2>{{ topic.title }}</h2>
          <p>{{ topic.description }}</p>
        </li>
      </ul>

      <template v-if="section.collection">
        <ul v-if="data?.state === 'ready'" class="site-grid">
          <li v-for="record in data.records" :key="`${record.academic?.kind ?? 'general'}:${record.slug}`" class="site-card">
            <p v-if="record.academic" class="text-sm font-semibold">{{ academicNames[record.academic.kind] }}</p>
            <h2>
              <NuxtLink v-if="section.collection === 'news'" :to="postPath(record.slug) ?? publicPaths.news" class="site-text-link">
                {{ record.title }}
              </NuxtLink>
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
            <a v-if="record.sourceUrl" :href="record.sourceUrl" class="site-text-link mt-4 inline-block" rel="noreferrer">
              {{ record.academic?.evidenceSource ?? publicUi.source }}
            </a>
          </li>
        </ul>
        <p v-else class="site-card">
          {{ data?.state === 'unavailable' ? publicUi.unavailable : section.empty }}
        </p>
      </template>
    </div>
  </div>
</template>
