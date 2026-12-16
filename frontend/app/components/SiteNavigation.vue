<script setup lang="ts">
import { isInternalTarget, mediaPath, safeMenuEntry } from '#shared/website'
import type { MenuEntry, WebsiteDraft } from '#shared/website'
import { publicPaths } from '~~/lib/site-routes'
import { copy } from '~/utils/messages'
import { audienceLinks, navigationLabels } from '~/utils/parity-copy'

const props = defineProps<{ website: WebsiteDraft | null, activePath: string, preview?: boolean, assets?: Record<string, string> }>()
const navId = useId()
const facultyId = useId()
const open = ref(false)
const menuButton = useTemplateRef<HTMLButtonElement>('menuButton')
const audience = useTemplateRef<HTMLDetailsElement>('audience')
const theme = props.preview ? undefined : useSiteTheme()

const defaultLinks: MenuEntry[] = (Object.keys(publicPaths) as (keyof typeof publicPaths)[])
  .map(key => ({ target: publicPaths[key], label: navigationLabels[key], visible: true }))
const links = computed(() => props.website?.menu?.flatMap((entry) => {
  const safe = safeMenuEntry(entry)
  return safe?.visible ? [safe] : []
}) ?? defaultLinks)
const logo = computed(() => props.preview
  ? props.assets?.[props.website?.logo_key ?? '']
  : mediaPath(props.website?.logo_key))
const failedLogo = ref<string>()
const siteName = computed(() => props.website?.name || copy.siteName)

function closeMenu(restoreFocus = false) {
  if (!open.value) return
  open.value = false
  if (restoreFocus) menuButton.value?.focus()
}

watch(() => props.activePath, () => {
  closeMenu()
  if (audience.value) audience.value.open = false
})
</script>

<template>
  <div class="site-topbar">
    <div class="site-container site-topbar-inner">
      <span class="site-university">{{ copy.university }}</span>
      <details ref="audience" class="audience-menu">
        <summary>I am / I want</summary>
        <div class="audience-links">
          <PublicLink :preview="preview" v-for="item in audienceLinks" :key="item.label" :to="publicPaths[item.page]">{{ item.label }}</PublicLink>
        </div>
      </details>
      <label v-if="!preview" class="theme-picker">
        <span class="sr-only">Colour theme</span>
        <select v-model="theme" aria-label="Colour theme">
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </label>
    </div>
  </div>

  <header class="site-header" @keydown.esc="closeMenu(true)">
    <div class="site-container">
      <div class="site-header-row">
        <PublicLink :preview="preview" to="/" class="site-brand" :aria-label="siteName" :aria-describedby="facultyId">
          <img v-if="logo && logo !== failedLogo" :key="logo" :src="logo" alt="" width="60" height="60"
            class="brand-image" @error="failedLogo = logo">
          <img v-else src="/brand/dut.webp" alt="DUT" width="60" height="60" class="brand-image">
          <span class="brand-text">
            <span :id="facultyId" class="brand-faculty">{{ copy.faculty }}</span>
            <strong class="brand-programme">{{ siteName }}</strong>
          </span>
        </PublicLink>
        <div class="site-header-actions">
          <PublicLink :preview="preview" to="/contact" class="site-secondary-action">Contact</PublicLink>
          <PublicLink :preview="preview" to="/global" class="site-action">Partner with us</PublicLink>
        </div>
        <button v-if="links.length" ref="menuButton" type="button" class="site-secondary-action site-menu-toggle"
          :aria-expanded="open" :aria-controls="navId" @click="open = !open">
          <span aria-hidden="true">☰</span> Menu
        </button>
      </div>
      <nav v-if="links.length" :id="navId" aria-label="Main navigation" class="site-primary-nav" :class="{ 'is-open': open }">
        <ul>
          <li v-for="(link, index) in links" :key="`${link.target}:${index}`">
            <PublicLink :preview="preview" :to="link.target" :external="!isInternalTarget(link.target)"
              :current="activePath === link.target" @click="closeMenu()">
              {{ link.label }}
            </PublicLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>
