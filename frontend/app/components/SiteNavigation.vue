<script setup lang="ts">
import { isInternalTarget, mediaPath, safeMenuEntry } from '#shared/website'
import type { WebsiteDraft } from '#shared/website'
import { publicPaths } from '~~/lib/site-routes'
import { copy } from '~/utils/messages'
import { audienceLinks, navigationLabels, navigationRows } from '~/utils/parity-copy'

const props = defineProps<{ website: WebsiteDraft | null, activePath: string, preview?: boolean, assets?: Record<string, string> }>()
const navId = useId()
const facultyId = useId()
const open = ref(false)
const navigation = useTemplateRef<HTMLElement>('navigation')
const menuButton = useTemplateRef<HTMLButtonElement>('menuButton')
const audience = useTemplateRef<HTMLDetailsElement>('audience')
const theme = props.preview ? undefined : useSiteTheme()

const defaultRows = navigationRows.map(row => ({
  kind: row.kind,
  links: row.pages.map(key => ({ target: publicPaths[key], label: navigationLabels[key] })),
}))
const rows = computed(() => {
  const menu = props.website?.menu
  if (!menu) return defaultRows
  const links = menu.flatMap((entry) => {
    const safe = safeMenuEntry(entry)
    return safe?.visible ? [safe] : []
  })
  return links.length ? [{ kind: 'custom', links }] : []
})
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

function closeAudience(restoreFocus = false) {
  const panel = audience.value
  if (!panel?.open) return
  panel.open = false
  if (restoreFocus) panel.querySelector('summary')?.focus()
}

function closeOutside(event: Event) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (!navigation.value?.contains(target) && !menuButton.value?.contains(target)) closeMenu()
  if (!audience.value?.contains(target)) closeAudience()
}

onMounted(() => {
  document.addEventListener('pointerdown', closeOutside)
  document.addEventListener('focusin', closeOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeOutside)
  document.removeEventListener('focusin', closeOutside)
})

watch(open, (expanded) => {
  if (expanded && navigation.value) navigation.value.scrollTop = 0
}, { flush: 'post' })

watch([() => props.activePath, rows], () => {
  closeMenu()
  closeAudience()
})
</script>

<template>
  <div class="site-topbar">
    <div class="site-container site-topbar-inner">
      <span class="site-university">{{ copy.university }}</span>
      <PublicLink :preview="preview" to="/global" class="site-partner">
        Partner with us
        <span aria-hidden="true">
          <svg class="inline-block" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M3 13 13 3M3 3h10v10" />
          </svg>
        </span>
      </PublicLink>
      <details ref="audience" class="audience-menu" @keydown.esc="closeAudience(true)">
        <summary>I am / I want</summary>
        <div class="audience-links" @click="closeAudience()">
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
        <button v-if="rows.length" ref="menuButton" type="button" class="site-secondary-action site-menu-toggle"
          :aria-expanded="open" :aria-controls="navId" @click="open = !open">
          <span class="menu-icon" aria-hidden="true" /> Menu
        </button>
      </div>
      <nav v-if="rows.length" :id="navId" ref="navigation" aria-label="Main navigation" class="site-primary-nav" :class="{ 'is-open': open }">
        <p class="site-menu-faculty">{{ copy.faculty }}</p>
        <ul v-for="row in rows" :key="row.kind" :class="'nav-' + row.kind">
          <li v-for="(link, index) in row.links" :key="`${link.target}:${index}`">
            <PublicLink :preview="preview" :to="link.target" :external="!isInternalTarget(link.target)"
              :class="{ 'is-section': link.target === publicPaths.news && activePath.startsWith('/news/') }"
              :current="activePath === link.target" @click="closeMenu()">
              <svg v-if="row.kind === 'shortcuts' && link.target === '/'" aria-hidden="true" width="16" height="16"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
                <path d="M3 10 12 3l9 7v11h-7v-7h-4v7H3z" />
              </svg>
              {{ link.label }}
            </PublicLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>
