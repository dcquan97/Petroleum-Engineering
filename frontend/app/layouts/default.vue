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
const main = useTemplateRef<HTMLElement>('main')

watch(() => route.path, async () => {
  await nextTick()
  main.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="site-shell">
    <a href="#main-content" class="skip-link">{{ copy.skipToContent }}</a>
    <SiteNavigation :website="website" />
    <main id="main-content" ref="main" tabindex="-1" class="site-main">
      <slot />
    </main>
    <footer class="site-footer">
      <div class="site-container flex flex-wrap justify-between gap-3 py-6">
        <NuxtLink to="/" class="font-semibold">{{ name }}</NuxtLink>
        <NuxtLink to="/contact">{{ copy.contact }}</NuxtLink>
      </div>
    </footer>
  </div>
</template>
