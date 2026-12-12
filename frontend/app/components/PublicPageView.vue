<script setup lang="ts">
import type { PublicPage } from '#shared/site-routes'
import type { ListResult } from '#shared/public-content'
import type { PageText } from '#shared/visual-page'
import type { WebsiteDraft } from '#shared/website'

defineProps<{
  section: PublicPage
  page: PageText | null
  website: WebsiteDraft | null
  listing?: ListResult
  preview?: boolean
  assets?: Record<string, string>
}>()
</script>

<template>
  <PublicHomeView v-if="section === 'home'" :page="page" :website="website" :preview="preview" :assets="assets" />
  <PublicSectionView v-else :section="section" :page="page" :website="website" :listing="listing" :preview="preview" />
</template>
