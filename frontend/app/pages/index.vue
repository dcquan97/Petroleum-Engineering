<script setup lang="ts">
import { mediaPath } from '#shared/website'
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '#shared/site-routes'
import { copy } from '~/utils/messages'
import { homeCopy } from '~/utils/public-copy'

const { data: page } = await usePublishedPost('home', 'pages')

const website = useState<WebsiteDraft | null>('public-website', () => null)
const banner = computed(() => mediaPath(website.value?.banner_key))
usePublicSeo(() => ({ title: copy.home, description: website.value?.description || homeCopy.description, path: publicPaths.home }))
</script>

<template>
  <div>
    <section class="site-hero">
      <div class="site-container py-16 sm:py-24">
        <h1>{{ homeCopy.title }}</h1>
        <p>{{ homeCopy.description }}</p>
        <div class="mt-8 flex flex-wrap gap-3">
          <NuxtLink :to="publicPaths.programme" class="site-action">{{ homeCopy.programmeLink }}</NuxtLink>
          <NuxtLink :to="publicPaths.study" class="site-secondary-action">{{ homeCopy.studyLink }}</NuxtLink>
        </div>
      </div>
    </section>
    <aside v-if="website?.banner_title || website?.banner_text || banner" class="site-container pt-6">
      <div class="site-card">
        <img v-if="banner" :src="banner" :alt="website?.banner_alt || ''" class="mb-4 max-h-72 w-full rounded object-contain">
        <h2 v-if="website?.banner_title">{{ website.banner_title }}</h2>
        <p v-if="website?.banner_text">{{ website.banner_text }}</p>
      </div>
    </aside>
    <section class="site-container site-body">
      <article v-if="page?.state === 'ready'" class="site-card mb-6 space-y-4">
        <h2>{{ page.record.title }}</h2>
        <p>{{ page.record.summary }}</p>
        <p v-for="(paragraph, index) in page.record.paragraphs" :key="index">{{ paragraph }}</p>
      </article>
      <h2 class="mb-6 text-2xl font-semibold tracking-tight">{{ homeCopy.exploreTitle }}</h2>
      <ul class="site-grid">
        <li v-for="topic in homeCopy.topics" :key="topic.page" class="site-card">
          <h3><NuxtLink :to="publicPaths[topic.page]" class="site-text-link">{{ topic.title }}</NuxtLink></h3>
          <p>{{ topic.description }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>
