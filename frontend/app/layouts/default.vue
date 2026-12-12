<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '#shared/site-routes'
import { footerLinks } from '~/utils/parity-copy'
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
      <div class="site-container">
        <nav aria-label="Footer"><ul class="footer-links">
          <li v-for="item in footerLinks" :key="item.page"><NuxtLink :to="publicPaths[item.page]">{{ item.label }}</NuxtLink></li>
        </ul></nav>
        <p>
          <a v-if="website?.contact_url" :href="website.contact_url" rel="noreferrer">Contact</a>
          <NuxtLink v-else to="/contact">Contact</NuxtLink>
          · {{ name }}
        </p>
        <p>Institutional figures and profiles appear only after approval.</p>
      </div>
    </footer>
    <nav class="site-mobile-cta" aria-label="Contact and partnership">
      <NuxtLink to="/contact" class="site-secondary-action">Contact</NuxtLink>
      <NuxtLink to="/global" class="site-action">Partner with us</NuxtLink>
    </nav>
  </div>
</template>
