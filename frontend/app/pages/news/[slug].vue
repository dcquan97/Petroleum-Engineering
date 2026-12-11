<script setup lang="ts">
import { postPath, publicPaths } from '#shared/site-routes'
import { publicUi } from '~/utils/public-copy'

definePageMeta({ key: route => route.path })

const slug = String(useRoute().params.slug ?? '')
const { data } = await usePublishedPost(slug)
const record = computed(() => data.value?.state === 'ready' ? data.value.record : undefined)
const unavailable = computed(() => data.value?.state === 'unavailable')
const title = computed(() => record.value?.title ?? (unavailable.value ? publicUi.postUnavailable : publicUi.postMissing))
const description = computed(() => record.value?.summary ?? (unavailable.value ? publicUi.unavailable : publicUi.postMissingDescription))

usePublicSeo(() => ({
  title: title.value,
  description: description.value,
  path: postPath(slug) ?? publicPaths.news,
  noindex: !record.value,
}))

if (import.meta.server && !record.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, unavailable.value ? 503 : 404)
}
</script>

<template>
  <article>
    <header class="site-hero">
      <div class="site-container py-12 sm:py-18">
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
    </header>
    <div class="site-container site-body">
      <div v-if="record" class="mb-8 max-w-3xl space-y-5 leading-relaxed">
        <p v-for="(paragraph, index) in record.paragraphs" :key="index">{{ paragraph }}</p>
        <a v-if="record.sourceUrl" :href="record.sourceUrl" class="site-text-link" rel="noreferrer">{{ publicUi.source }}</a>
      </div>
      <NuxtLink :to="publicPaths.news" class="site-text-link">{{ publicUi.backToNews }}</NuxtLink>
    </div>
  </article>
</template>
