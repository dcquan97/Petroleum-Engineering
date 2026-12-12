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
      <div class="site-container hero-grid">
        <div>
          <span class="hero-pill">Process-focused engineering</span>
          <h1>{{ page?.state === 'ready' ? page.record.title : homeCopy.title }}</h1>
          <p>{{ page?.state === 'ready' ? page.record.summary : homeCopy.description }}</p>
          <div class="hero-actions">
            <NuxtLink to="/study" class="site-action">Explore the programme</NuxtLink>
            <NuxtLink to="/people" class="site-secondary-action">Meet our experts</NuxtLink>
            <NuxtLink to="/global" class="site-teal-action">Partner with us</NuxtLink>
          </div>
        </div>
        <ProcessPlantIllustration />
      </div>
    </section>

    <div class="site-container">
      <dl class="site-stats" aria-label="Programme overview">
        <div><dt>Since</dt><dd>To be verified</dd></div>
        <div><dt>QS by subject</dt><dd>To be verified</dd></div>
        <div><dt>Programme emphasis</dt><dd>Process + equipment + safety</dd></div>
        <div><dt>Industry topics</dt><dd>Refining · gas · energy</dd></div>
      </dl>
    </div>

    <aside v-if="website?.banner_title || website?.banner_text || banner" class="site-container pt-6">
      <div class="site-card">
        <img v-if="banner" :src="banner" :alt="website?.banner_alt || ''" class="mb-4 max-h-72 w-full rounded object-contain">
        <h2 v-if="website?.banner_title">{{ website.banner_title }}</h2>
        <p v-if="website?.banner_text">{{ website.banner_text }}</p>
      </div>
    </aside>

    <section class="site-container site-body">
      <article v-if="page?.state === 'ready' && page.record.paragraphs.length" class="site-card mb-6 space-y-4">
        <p v-for="(paragraph, index) in page.record.paragraphs" :key="index">{{ paragraph }}</p>
      </article>
      <h2>What our engineers learn</h2>
      <p class="section-intro">Core petroleum engineering topics for students, employers and prospective partners.</p>
      <CompetencyCards />
      <div class="career-research-grid">
        <CareerPathways />
        <section class="research-panel">
          <h2>Research &amp; global collaboration</h2>
          <p>Explore research themes and find ways to collaborate.</p>
          <div class="hero-actions">
            <NuxtLink to="/research" class="site-teal-action">View research</NuxtLink>
            <NuxtLink to="/global" class="site-secondary-action">Collaborate</NuxtLink>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>
