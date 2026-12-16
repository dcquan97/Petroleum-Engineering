<script setup lang="ts">
import type { ListResult } from '#shared/public-content'
import { postPath, publicPaths } from '~~/lib/site-routes'

defineProps<{ preview?: boolean }>()
// Load the optional feed after hydration, including in the CMS preview.
const { data } = useFetch<ListResult>('/api/v1/public/news', {
  key: 'home-latest-news', server: false, lazy: true, retry: 0,
})
const latest = computed(() => data.value?.state === 'ready'
  ? [...data.value.records].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 3)
  : [])
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
</script>

<template>
  <section v-if="latest.length" class="site-container home-section home-news">
    <header>
      <h2>Latest news</h2>
      <PublicLink :to="publicPaths.news" :preview="preview">All news &amp; events</PublicLink>
    </header>
    <ul>
      <li v-for="record in latest" :key="record.slug">
        <time :datetime="record.publishedAt">{{ date.format(new Date(record.publishedAt)) }}</time>
        <h3>
          <PublicLink :to="postPath(record.slug) ?? publicPaths.news" :preview="preview">{{ record.title }}</PublicLink>
        </h3>
      </li>
    </ul>
  </section>
</template>
