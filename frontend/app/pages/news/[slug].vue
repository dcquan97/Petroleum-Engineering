<script setup lang="ts">
import { postPath, publicPaths } from '~~/lib/site-routes'
import { publicUi } from '~/utils/public-copy'

definePageMeta({ key: route => route.path })

const slug = String(useRoute().params.slug ?? '')
const { data } = await usePublishedPost(slug)
const record = computed(() => data.value?.state === 'ready' ? data.value.record : undefined)
const unavailable = computed(() => data.value?.state === 'unavailable')
const title = computed(() => record.value?.title ?? (unavailable.value ? publicUi.postUnavailable : publicUi.postMissing))
const description = computed(() => record.value?.summary ?? (unavailable.value ? publicUi.unavailable : publicUi.postMissingDescription))

const seo = computed(() => {
  const article = record.value?.articleDocument
  return article?.version === 2 ? article.seo : undefined
})

usePublicSeo(() => ({
  title: seo.value?.title.trim() || title.value,
  description: seo.value?.description.trim() || description.value,
  path: postPath(slug) ?? publicPaths.news,
  noindex: !record.value,
}))

if (import.meta.server && !record.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, unavailable.value ? 503 : 404)
}
</script>

<template>
  <PublicArticleView :title="title" :summary="description" :paragraphs="record?.paragraphs"
    :article-document="record?.articleDocument" :cover-post-slug="record ? slug : undefined" :published-at="record?.publishedAt" :source-url="record?.sourceUrl" />
</template>
