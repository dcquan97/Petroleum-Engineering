<script setup lang="ts">
import { isInternalTarget, mediaPath } from '#shared/website'
import type { MenuEntry, WebsiteDraft } from '#shared/website'
import { publicPaths } from '#shared/site-routes'
import { copy } from '~/utils/messages'
import { audienceLinks, navigationLabels } from '~/utils/parity-copy'

const props = defineProps<{ website: WebsiteDraft | null }>()
const route = useRoute()
const open = ref(false)
const menuButton = useTemplateRef<HTMLButtonElement>('menuButton')
const audience = useTemplateRef<HTMLDetailsElement>('audience')
const theme = useSiteTheme()

const defaultLinks: MenuEntry[] = (Object.keys(publicPaths) as (keyof typeof publicPaths)[])
  .map(key => ({ target: publicPaths[key], label: navigationLabels[key], visible: true }))
const links = computed(() => props.website?.menu ?? defaultLinks)
const logo = computed(() => mediaPath(props.website?.logo_key))

function closeMenu(restoreFocus = false) {
  if (!open.value) return
  open.value = false
  if (restoreFocus) menuButton.value?.focus()
}

watch(() => route.path, () => {
  closeMenu()
  if (audience.value) audience.value.open = false
})
</script>

<template>
  <div class="site-topbar">
    <div class="site-container site-topbar-inner">
      <span>{{ website?.name || copy.siteName }}</span>
      <details ref="audience" class="audience-menu">
        <summary>I am / I want</summary>
        <div class="audience-links">
          <NuxtLink v-for="item in audienceLinks" :key="item.label" :to="publicPaths[item.page]">{{ item.label }}</NuxtLink>
        </div>
      </details>
      <div class="site-topbar-options">
        <span>English · Tiếng Việt (planned)</span>
        <label class="theme-picker">
          <span class="sr-only">Colour theme</span>
          <select v-model="theme" aria-label="Colour theme">
            <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
          </select>
        </label>
      </div>
    </div>
  </div>

  <header class="site-header" @keydown.esc="closeMenu(true)">
    <div class="site-container">
      <div class="site-header-row">
        <NuxtLink to="/" class="site-brand">
          <img v-if="logo" :src="logo" alt="" width="42" height="42" class="brand-mark brand-image">
          <span v-else aria-hidden="true" class="brand-mark">PE</span>
          <span>{{ website?.name || copy.siteName }}</span>
        </NuxtLink>
        <div class="site-header-actions">
          <NuxtLink to="/contact" class="site-secondary-action">Contact</NuxtLink>
          <NuxtLink to="/global" class="site-action">Partner with us</NuxtLink>
        </div>
        <button v-if="links.length" ref="menuButton" type="button" class="site-secondary-action site-menu-toggle"
          :aria-expanded="open" aria-controls="primary-navigation" @click="open = !open">
          <span aria-hidden="true">☰</span> Menu
        </button>
      </div>
      <nav v-if="links.length" id="primary-navigation" aria-label="Main navigation" class="site-primary-nav" :class="{ 'is-open': open }">
        <ul>
          <li v-for="(link, index) in links" :key="`${link.target}:${index}`">
            <NuxtLink :to="link.target" :external="!isInternalTarget(link.target)"
              :rel="isInternalTarget(link.target) ? undefined : 'noreferrer'"
              :aria-current="route.path === link.target ? 'page' : undefined" @click="closeMenu()">
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>
