<script setup lang="ts">
import { mediaPath } from '#shared/website'
import type { WebsiteDraft } from '#shared/website'
import type { PageText } from '#shared/visual-page'
import { publicPaths } from '~~/lib/site-routes'
import { homeCopy } from '~/utils/public-copy'
import { defaultHomeSettings } from '~/utils/visual-page-copy'

const props = defineProps<{
  page: PageText | null
  website: WebsiteDraft | null
  preview?: boolean
  assets?: Record<string, string>
}>()
const fallback = defaultHomeSettings()
const home = computed(() => props.page?.visualLayout?.home ?? fallback)
const image = (key?: string) => props.preview ? (key ? props.assets?.[key] : undefined) : mediaPath(key)
const failedHero = ref<string>()
const hero = computed(() => {
  const src = image(home.value.heroImage)
  return src && src !== failedHero.value ? src : undefined
})
const summary = computed(() => props.page?.summary ?? homeCopy.description)
const banner = computed(() => image(props.website?.banner_key))
const shortcuts = [
  { label: 'Study & careers', to: publicPaths.study,
    icon: 'M2 12 20 4l18 8-18 8z M9 16v10q11 8 22 0V16 M36 13v12m0 0-1 4h2z' },
  { label: 'Research', to: publicPaths.research,
    icon: 'M13 3h14 M16 3v12L6 31q-3 5 3 5h22q6 0 3-5L24 15V3 M12 22q4-2 8 0t8 0 M17 29h.1 M23 26h.1' },
  { label: 'Industry partners', to: publicPaths.global,
    icon: 'M2 21 7 9l5 2-5 12z M38 21 33 9l-5 2 5 12z M11 13l7-1 2 1 M29 13l-6-1q-2-1-4 1l-5 5q2 3 5 1l3-2 9 8q2 3-2 4l-5-4 M29 29q-1 4-4 2l-4-4 M25 31q-2 4-5 1l-3-3 M8 22l10 9 M32 22l-2 2' },
]
const ordered = computed(() => home.value.sections.filter(section => section.visible && (
  section.kind !== 'banner' || props.website?.banner_title || props.website?.banner_text || banner.value
)).filter(section => section.kind !== 'body' || props.page?.paragraphs.length))
</script>

<template>
  <div>
    <section class="site-hero">
      <div class="hero-art">
        <img v-if="hero" :src="hero" :alt="home.heroAlt" fetchpriority="high" @error="failedHero = hero">
        <img v-else src="/images/petroleum-lab.webp" width="1902" height="827"
          srcset="/images/petroleum-lab-1100.webp 1100w, /images/petroleum-lab.webp 1902w"
          sizes="(max-width: 460px) 870px, (max-width: 640px) 900px, 1902px" fetchpriority="high"
          class="hero-lab" alt="Illustration of two students checking a pressure gauge in a petroleum engineering laboratory">
      </div>
      <div class="site-container hero-grid">
        <div class="hero-copy">
          <span v-if="home.heroLabel" class="hero-pill">{{ home.heroLabel }}</span>
          <h1>{{ page?.title ?? homeCopy.title }}</h1>
          <p v-if="summary" :class="{ 'hero-default-summary': !page }">{{ summary }}</p>
          <div v-if="home.actions.length" class="hero-actions">
            <PublicLink v-for="(action, index) in home.actions" :key="index" :to="action.target" :preview="preview"
              :external="action.target.startsWith('https://')">
              {{ action.label }}
              <svg v-if="index === 0" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12h19m-7-7 7 7-7 7" />
              </svg>
            </PublicLink>
          </div>
        </div>
      </div>
    </section>

    <div class="home-public-sections">
      <div v-for="section in ordered" :key="section.kind" class="site-container home-section" :class="'home-section-' + section.kind">
        <nav v-if="section.kind === 'stats'" class="home-shortcuts" aria-label="Explore petroleum engineering">
          <PublicLink v-for="link in shortcuts" :key="link.to" :to="link.to" :preview="preview">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor"
              stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true">
              <path :d="link.icon" />
            </svg>
            {{ link.label }}
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
              stroke-linejoin="round" stroke-linecap="round" stroke-width="2.4" aria-hidden="true">
              <path d="M4 16 16 4M5 4h11v11" />
            </svg>
          </PublicLink>
        </nav>
        <aside v-else-if="section.kind === 'banner'" class="site-card">
          <img v-if="banner" :src="banner" :alt="website?.banner_alt || ''" class="mb-4 max-h-72 w-full rounded object-contain">
          <h2 v-if="website?.banner_title">{{ website.banner_title }}</h2>
          <p v-if="website?.banner_text">{{ website.banner_text }}</p>
        </aside>
        <article v-else-if="section.kind === 'body'" class="site-card space-y-4">
          <p v-for="(paragraph, index) in page?.paragraphs" :key="index">{{ paragraph }}</p>
        </article>
        <section v-else-if="section.kind === 'competencies'">
          <h2>{{ home.competencyTitle }}</h2>
          <p v-if="home.competencyIntro" class="section-intro">{{ home.competencyIntro }}</p>
          <CompetencyCards :cards="home.cards" />
        </section>
        <div v-else class="career-research-grid">
          <CareerPathways />
          <section class="research-panel">
            <h2>Research &amp; global collaboration</h2>
            <p>Explore research topics or propose a joint project, a student placement or a technical visit.</p>
            <div class="hero-actions">
              <PublicLink to="/research" :preview="preview" class="site-teal-action">View research</PublicLink>
              <PublicLink to="/global" :preview="preview" class="site-secondary-action">Collaborate</PublicLink>
            </div>
          </section>
        </div>
      </div>
      <HomeNews :preview="preview" />
    </div>
  </div>
</template>
