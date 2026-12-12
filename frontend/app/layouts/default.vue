<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { copy } from '~/utils/messages'

const website = useState<WebsiteDraft | null>('public-website', () => null)
const { data } = await useAsyncData('published-website', async () => {
  try {
    return await $fetch<{ settings: WebsiteDraft | null }>('/api/v1/public/website', { retry: 0 })
  } catch {
    return { settings: null }
  }
})
website.value = data.value?.settings ?? null
const name = computed(() => website.value?.name || copy.siteName)
useHead({ titleTemplate: title => title ? `${title} | ${name.value}` : name.value })

const route = useRoute()

watch(() => route.path, async () => {
  await nextTick()
  document.getElementById('main-content')?.focus({ preventScroll: true })
})
</script>

<template>
  <PublicChrome :website="website" :active-path="route.path"><slot /></PublicChrome>
</template>
