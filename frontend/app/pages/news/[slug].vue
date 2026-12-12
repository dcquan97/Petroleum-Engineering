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
  <article class="site-container site-body">
    <div class="mx-auto max-w-[760px] space-y-5">
      <NuxtLink :to="publicPaths.news" class="site-text-link">← News &amp; events</NuxtLink>
      <h1>{{ title }}</h1>
      <p v-if="record"><time :datetime="record.publishedAt">{{ record.publishedAt.slice(0, 10) }}</time></p>
      <p>{{ description }}</p>
      <div v-if="record" class="space-y-5 leading-relaxed">
        <p v-for="(paragraph, index) in record.paragraphs" :key="index" class="whitespace-pre-line">{{ paragraph }}</p>
        <a v-if="record.sourceUrl" :href="record.sourceUrl" class="site-text-link" rel="noreferrer">{{ publicUi.source }}</a>
      </div>
    </div>
  </article>
</template>
