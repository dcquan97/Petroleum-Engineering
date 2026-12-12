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
const hero = computed(() => image(home.value.heroImage))
const banner = computed(() => image(props.website?.banner_key))
const ordered = computed(() => home.value.sections.filter(section => section.visible && (
  section.kind !== 'banner' || props.website?.banner_title || props.website?.banner_text || banner.value
)).filter(section => section.kind !== 'body' || props.page?.paragraphs.length))
const actionStyles = ['site-action', 'site-secondary-action', 'site-teal-action']
</script>

<template>
  <div>
    <section class="site-hero">
      <div class="site-container hero-grid">
        <div>
          <span v-if="home.heroLabel" class="hero-pill">{{ home.heroLabel }}</span>
          <h1>{{ page?.title ?? homeCopy.title }}</h1>
          <p>{{ page?.summary ?? homeCopy.description }}</p>
          <div v-if="home.actions.length" class="hero-actions">
            <PublicLink v-for="(action, index) in home.actions" :key="index" :to="action.target" :preview="preview"
              :external="action.target.startsWith('https://')" :class="actionStyles[index]">{{ action.label }}</PublicLink>
          </div>
        </div>
        <img v-if="hero" :src="hero" :alt="home.heroAlt" class="max-h-96 w-full rounded object-contain">
        <ProcessPlantIllustration v-else />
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
