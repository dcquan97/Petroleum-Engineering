<script setup lang="ts">
import { visualEditorLogoutEvent } from '~/composables/useVisualEditor'

const { identity, request, refresh, clearSession } = useAdminApi()
const route = useRoute()
const academic = computed(() => route.query.scope === 'academic')
const error = ref('')
const loggingOut = ref(false)
const theme = useSiteTheme()
useHead({ htmlAttrs: { lang: 'vi' } })
useSeoMeta({ robots: 'noindex, nofollow' })
const links = computed(() => [
  { to: '/admin', label: 'Tổng quan', icon: '▦', current: route.path === '/admin' },
  { to: '/admin/pages', label: 'Quản lý trang', icon: '▣', current: route.path === '/admin/pages' || route.path.startsWith('/admin/pages/') },
  { to: '/admin/content', label: 'Nội dung', icon: '≡', current: route.path === '/admin/content' && !academic.value },
  { to: '/admin/content/new', label: 'Bài viết mới', icon: '+', current: route.path === '/admin/content/new' },
  { to: '/admin/content?scope=academic', label: 'Học thuật', icon: '◇', current: route.path === '/admin/content' && academic.value },
  ...(identity.value?.role === 'site_admin' ? [{ to: '/admin/website', label: 'Website và menu', icon: '⚙', current: route.path === '/admin/website' }] : []),
  { to: '/admin/media', label: 'Thư viện tệp', icon: '▤', current: route.path === '/admin/media' },
  { to: '/admin/guide', label: 'Hướng dẫn sử dụng', icon: '?', current: route.path === '/admin/guide' },
])
const main = useTemplateRef<HTMLElement>('adminMain')
watch(() => route.fullPath, async () => {
  await nextTick()
  if (!route.hash) main.value?.focus({ preventScroll: true })
})

let sessionChannel: BroadcastChannel | undefined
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
  if (typeof BroadcastChannel !== 'undefined') {
    sessionChannel = new BroadcastChannel('pe-cms-session')
    sessionChannel.onmessage = (event) => {
      if (event.data !== 'changed' || !identity.value) return
      clearSession()
      void navigateTo('/admin/login', { replace: true })
    }
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', checkSession)
  sessionChannel?.close()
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
      <NuxtLink to="/" class="admin-sidebar-brand"><span class="brand-mark" aria-hidden="true">PE</span><strong>Petroleum Admin</strong></NuxtLink>
      <nav aria-label="Quản trị">
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="admin-nav" :aria-current="link.current ? 'page' : undefined" :aria-current-value="link.current ? 'page' : 'false'">
          <span aria-hidden="true">{{ link.icon }}</span>{{ link.label }}
        </NuxtLink>
        <button type="button" class="admin-nav" :disabled="loggingOut" @click="logout">
          <span aria-hidden="true">↪</span>{{ loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất' }}
        </button>
      </nav>
      <small>{{ identity.site.name }} · {{ identity.role }}</small>
    </aside>
    <main id="admin-main" ref="adminMain" tabindex="-1" class="admin-main">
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
      <slot />
    </main>
  </div>
</template>
