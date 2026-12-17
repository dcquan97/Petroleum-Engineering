<script setup lang="ts">
import { articlePublicationDate } from '~~/lib/article-date'
import type { ArticleDocument } from '~~/lib/article-document'
import { publicPaths } from '~~/lib/site-routes'
import { publicUi } from '~/utils/public-copy'

const props = defineProps<{
  title: string
  summary: string
  paragraphs?: string[]
  articleDocument?: ArticleDocument
  publishedAt?: string
  sourceUrl?: string
  preview?: boolean
  coverPostSlug?: string
  assetIds?: Record<string, number>
}>()
const publicationDate = computed(() => articlePublicationDate(props.publishedAt))
</script>

<template>
  <article class="site-container site-body [overflow-wrap:anywhere]">
    <div class="mx-auto max-w-[760px] space-y-5">
      <span v-if="preview" class="text-sm">← News &amp; events</span>
      <NuxtLink v-else :to="publicPaths.news" class="site-text-link">← News &amp; events</NuxtLink>
      <h3 v-if="preview" class="preview-title">{{ title }}</h3>
      <h1 v-else>{{ title }}</h1>
      <p v-if="publicationDate">Published <time :datetime="publishedAt">{{ publicationDate }}</time></p>
      <p>{{ summary }}</p>
      <ArticleDocumentBody v-if="paragraphs || articleDocument" :document="articleDocument" :paragraphs="paragraphs" :cover-post-slug="coverPostSlug" :preview="preview" :asset-ids="assetIds" />
      <template v-if="paragraphs && sourceUrl">
        <span v-if="preview">{{ publicUi.source }}</span>
        <a v-else :href="sourceUrl" class="site-text-link" rel="noreferrer">{{ publicUi.source }}</a>
      </template>
    </div>
  </article>
</template>

<style scoped>
.preview-title { font-size: clamp(2rem, 3.6cqw, 4rem); margin: 0 0 .5em; }
</style>
