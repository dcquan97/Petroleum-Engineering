<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '~~/lib/site-routes'
import { copy } from '~/utils/messages'
import { homeCopy } from '~/utils/public-copy'

const { data: result } = await usePublishedPost('home', 'pages')
const website = useState<WebsiteDraft | null>('public-website', () => null)
const page = computed(() => result.value?.state === 'ready' ? result.value.record : null)
usePublicSeo(() => ({
  title: page.value?.visualLayout ? page.value.title : copy.home,
  description: website.value?.description || (page.value?.visualLayout && page.value.summary) || homeCopy.description,
  path: publicPaths.home,
}))
</script>

<template>
  <PublicPageView section="home" :page="page" :website="website" />
</template>
