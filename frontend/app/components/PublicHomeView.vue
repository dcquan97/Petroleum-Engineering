<script setup lang="ts">
import { mediaPath } from '#shared/website'
import type { WebsiteDraft } from '#shared/website'
import type { PageText } from '#shared/visual-page'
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
const ordered = computed(() => home.value.sections.filter(section => section.visible && (
  section.kind !== 'banner' || props.website?.banner_title || props.website?.banner_text || banner.value
)).filter(section => section.kind !== 'body' || props.page?.paragraphs.length))
</script>

<template>
  <div>
    <section class="site-hero">
      <div class="hero-art">
        <img v-if="hero" :src="hero" :alt="home.heroAlt" fetchpriority="high" @error="failedHero = hero">
        <img v-else src="/images/petroleum-lab.webp" width="1902" height="827" fetchpriority="high"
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
        <dl v-if="section.kind === 'stats'" class="site-stats" aria-label="Programme overview">
          <div><dt>Since</dt><dd>To be verified</dd></div>
          <div><dt>QS by subject</dt><dd>To be verified</dd></div>
          <div><dt>Programme emphasis</dt><dd>Process + equipment + safety</dd></div>
          <div><dt>Industry topics</dt><dd>Refining · gas · energy</dd></div>
        </dl>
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
            <p>Explore research themes and find ways to collaborate.</p>
            <div class="hero-actions">
              <PublicLink to="/research" :preview="preview" class="site-teal-action">View research</PublicLink>
              <PublicLink to="/global" :preview="preview" class="site-secondary-action">Collaborate</PublicLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
