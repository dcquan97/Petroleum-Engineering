<script setup lang="ts">
import { isInternalTarget, mediaPath } from '#shared/website'
import type { MenuEntry, WebsiteDraft } from '#shared/website'
import { publicPaths } from '#shared/site-routes'
import { copy } from '~/utils/messages'
import { publicUi, sections } from '~/utils/public-copy'

const route = useRoute()
const menu = useTemplateRef<HTMLDetailsElement>('menu')
const props = defineProps<{ website: WebsiteDraft | null }>()
const defaultLinks: MenuEntry[] = [
  { target: publicPaths.home, label: copy.home, visible: true },
  ...Object.entries(sections).map(([key, section]) => ({
    target: publicPaths[key as keyof typeof sections],
    label: section.title,
    visible: true,
  })),
]
const links = computed(() => props.website?.menu ?? defaultLinks)
const logo = computed(() => mediaPath(props.website?.logo_key))

function currentPage(path: string) {
  return path === route.path ? 'page' : undefined
}

function closeMenu() {
  if (menu.value) menu.value.open = false
}

function escapeMenu() {
  if (!menu.value?.open) return
  closeMenu()
  menu.value.querySelector('summary')?.focus()
}
</script>

<template>
  <header class="site-header">
    <div class="site-container flex flex-wrap items-center justify-between gap-4 py-5">
      <NuxtLink to="/" class="inline-flex min-h-11 items-center gap-3 font-semibold tracking-tight">
        <img v-if="logo" :src="logo" alt="" width="40" height="40" class="size-10 shrink-0 rounded object-contain">
        <span v-else class="brand-mark shrink-0" aria-hidden="true">PE</span>
        {{ website?.name || copy.siteName }}
      </NuxtLink>
      <details v-if="links.length" ref="menu" class="mobile-menu xl:hidden" @keydown.esc="escapeMenu">
        <summary class="min-h-11 cursor-pointer rounded-md border border-white/35 px-3 py-2 font-semibold">
          {{ publicUi.menu }}
        </summary>
        <nav :aria-label="publicUi.nav" class="mobile-links">
          <NuxtLink
            v-for="(link, index) in links"
            :key="`${link.target}:${index}`"
            :to="link.target" :external="!isInternalTarget(link.target)" :rel="isInternalTarget(link.target) ? undefined : 'noreferrer'"
            :aria-current="currentPage(link.target)"
            @click="closeMenu"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </details>
    </div>
    <nav v-if="links.length" :aria-label="publicUi.nav" class="desktop-links hidden xl:block">
      <div class="site-container flex flex-wrap gap-x-5 gap-y-2">
        <NuxtLink v-for="(link, index) in links" :key="`${link.target}:${index}`" :to="link.target" :external="!isInternalTarget(link.target)" :rel="isInternalTarget(link.target) ? undefined : 'noreferrer'" :aria-current="currentPage(link.target)">
          {{ link.label }}
        </NuxtLink>
      </div>
    </nav>
  </header>
</template>
