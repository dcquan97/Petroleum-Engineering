<script setup lang="ts">
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '~~/lib/site-routes'
import { footerLinks } from '~/utils/parity-copy'
import { copy } from '~/utils/messages'

const props = defineProps<{ website: WebsiteDraft | null, activePath: string, preview?: boolean, assets?: Record<string, string> }>()
const name = computed(() => props.website?.name || copy.siteName)
</script>

<template>
  <div class="site-viewport">
    <div class="site-shell" :class="{ 'site-shell-preview': preview }">
      <a v-if="!preview" href="#main-content" class="skip-link">{{ copy.skipToContent }}</a>
      <SiteNavigation :website="website" :active-path="activePath" :preview="preview" :assets="assets" />
      <component :is="preview ? 'div' : 'main'" :id="preview ? undefined : 'main-content'"
        :tabindex="preview ? undefined : -1" class="site-main">
        <slot />
      </component>
      <footer class="site-footer">
        <div class="site-container">
          <nav aria-label="Footer"><ul class="footer-links">
            <li v-for="item in footerLinks" :key="item.page"><PublicLink :preview="preview" :to="publicPaths[item.page]">{{ item.label }}</PublicLink></li>
          </ul></nav>
          <p>
            <PublicLink v-if="website?.contact_url" :to="website.contact_url" :preview="preview" external>Contact</PublicLink>
            <PublicLink :preview="preview" v-else to="/contact">Contact</PublicLink>
            · {{ name }}
          </p>
          <p>Institutional figures and profiles appear only after approval.</p>
        </div>
      </footer>
      <nav class="site-mobile-cta" aria-label="Contact and partnership">
        <PublicLink :preview="preview" to="/contact" class="site-secondary-action">Contact</PublicLink>
        <PublicLink :preview="preview" to="/global" class="site-action">Partner with us</PublicLink>
      </nav>
    </div>
  </div>
</template>
