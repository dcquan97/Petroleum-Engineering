<script setup lang="ts">
import { visualEditorLogoutEvent } from '~/composables/useVisualEditor'

const { identity, generation, request, refresh, listenForSessionChanges } = useAdminApi()
const route = useRoute()
const { dismiss, show } = useAdminToast()
// Nuxt delays useRoute until the next page mounts. The login slot must mount first.
const { currentRoute } = useRouter()
const academic = computed(() => route.query.scope === 'academic')
const error = ref('')
function showInvalidField(event: Event) {
  if (!identity.value) return
  const field = event.target
  if (field instanceof HTMLElement && field === field.closest('form')?.querySelector(':invalid:not(fieldset)')) {
    show('Kiểm tra ô được đánh dấu trước khi lưu.', 'error')
  }
}
const loggingOut = ref(false)
const theme = useSiteTheme()
useHead({ htmlAttrs: { lang: 'vi' } })
useSeoMeta({ robots: 'noindex, nofollow' })
const primary = computed(() => [
  { to: '/admin', label: 'Tổng quan', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', current: route.path === '/admin' },
  { to: '/admin/content', label: 'Nội dung', icon: 'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5', current: route.path.startsWith('/admin/content') && route.path !== '/admin/content/new' && !academic.value },
  { to: '/admin/content/new', label: 'Viết bài', icon: 'M12 5v14M5 12h14', current: route.path === '/admin/content/new' && !academic.value },
  { to: '/admin/media', label: 'Thư viện', icon: 'M3 4h18v16H3zM3 17l5-5 4 4 3-3 6 6M14 9a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0', current: route.path === '/admin/media' },
])
const secondary = computed(() => [
  { to: '/admin/pages', label: 'Quản lý trang', icon: '▣', current: route.path === '/admin/pages' || route.path.startsWith('/admin/pages/') },
  { to: '/admin/content?scope=academic', label: 'Học thuật', icon: '◇', current: academic.value },
  ...(identity.value?.role === 'site_admin' ? [{ to: '/admin/website', label: 'Website và menu', icon: '⚙', current: route.path === '/admin/website' }] : []),
  { to: '/admin/guide', label: 'Hướng dẫn sử dụng', icon: '?', current: route.path === '/admin/guide' || route.path.startsWith('/admin/guide/') },
])
const more = ref(false)
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const nav = useTemplateRef<HTMLElement>('nav')
function closeMenu(event: Event) {
  if (more.value && event.target instanceof Node && !nav.value?.contains(event.target)) more.value = false
}
function escapeMenu() {
  if (!more.value) return
  more.value = false
  toggle.value?.focus()
}
watch(identity, (user) => {
  if (!user) dismiss()
  if (!user && !loggingOut.value && route.path !== '/admin/login') void navigateTo('/admin/login', { replace: true })
})
const main = useTemplateRef<HTMLElement>('adminMain')
watch(() => route.fullPath, async () => {
  more.value = false
  await nextTick()
  if (!route.hash) main.value?.focus({ preventScroll: true })
})

let stopListening: (() => void) | undefined
async function checkSession() {
  if (!identity.value || document.visibilityState !== 'visible') return
  try {
    await refresh()
  } catch {
    // The API client clears a session that can no longer be verified.
  }
}
onMounted(() => {
  window.addEventListener('focus', checkSession)
  document.addEventListener('pointerdown', closeMenu)
  document.addEventListener('focusin', closeMenu)
  stopListening = listenForSessionChanges()
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', checkSession)
  document.removeEventListener('pointerdown', closeMenu)
  document.removeEventListener('focusin', closeMenu)
  stopListening?.()
})

async function logout() {
  if (loggingOut.value || !window.dispatchEvent(new Event(visualEditorLogoutEvent, { cancelable: true }))) return
  loggingOut.value = true
  error.value = ''
  try {
    await request('session', 'DELETE', {})
    await navigateTo('/admin/login', { replace: true })
  } catch (cause) {
    if (!identity.value) await navigateTo('/admin/login', { replace: true })
    else error.value = adminError(cause)
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div class="admin-shell" :class="{ 'admin-authenticated': identity }">
    <a href="#admin-main" class="skip-link">Chuyển đến nội dung</a>
    <aside v-if="identity" class="admin-sidebar">
      <NuxtLink to="/" class="admin-sidebar-brand">
        <img src="/brand/dut.webp" alt="DUT" width="42" height="42">
        <strong>Petroleum Admin</strong>
      </NuxtLink>
      <nav ref="nav" aria-label="Quản trị" @keydown.esc="escapeMenu">
        <NuxtLink v-for="link in primary" :key="link.to" :to="link.to" class="admin-nav"
          :aria-label="link.label === 'Thư viện' ? 'Thư viện tệp' : undefined"
          :aria-current="link.current ? 'page' : undefined" :aria-current-value="link.current ? 'page' : 'false'" @click="more = false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path :d="link.icon" /></svg>
          {{ link.label }}
        </NuxtLink>
        <button ref="toggle" type="button" class="admin-nav admin-toggle" :class="{ 'is-active': secondary.some(link => link.current) }"
          aria-controls="admin-more" :aria-expanded="more" @click="more = !more">
          <span aria-hidden="true">•••</span>Thêm
        </button>
        <div id="admin-more" class="admin-more" :class="{ 'is-open': more }">
          <NuxtLink v-for="link in secondary" :key="link.to" :to="link.to" class="admin-nav"
            :aria-current="link.current ? 'page' : undefined" :aria-current-value="link.current ? 'page' : 'false'" @click="more = false">
            <span aria-hidden="true">{{ link.icon }}</span>{{ link.label }}
          </NuxtLink>
          <button type="button" class="admin-nav" :disabled="loggingOut" @click="logout">
            <span aria-hidden="true">↪</span>{{ loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất' }}
          </button>
        </div>
      </nav>
      <small>{{ identity.site.name }} · {{ identity.role }}</small>
    </aside>
    <AdminToast v-if="identity" />
    <main id="admin-main" ref="adminMain" tabindex="-1" class="admin-main" @invalid.capture="showInvalidField">
      <div class="admin-context">
        <NuxtLink v-if="!identity" to="/" class="site-text-link">Petroleum Engineering</NuxtLink>
        <p v-else class="admin-mobile-context">{{ identity.site.name }} · {{ identity.role }}</p>
        <label class="admin-theme"><span class="sr-only">Chủ đề màu</span>
          <select v-model="theme" aria-label="Chủ đề màu">
            <option value="system">Hệ thống</option><option value="light">Sáng</option><option value="dark">Tối</option>
          </select>
        </label>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <!-- The guest form owns its submit feedback; only authenticated content
           should remount when the session generation changes. -->
      <slot v-if="currentRoute.path === '/admin/login'" key="admin-sign-in" />
      <slot v-else-if="identity" :key="generation" />
    </main>
  </div>
</template>
