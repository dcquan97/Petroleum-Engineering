<script setup lang="ts">
const { identity, request } = useAdminApi()
const route = useRoute()
const academic = computed(() => route.query.scope === 'academic')
const error = ref('')
const loggingOut = ref(false)
useHead({ htmlAttrs: { lang: 'vi' } })
useSeoMeta({ robots: 'noindex, nofollow' })

async function logout() {
  if (loggingOut.value) return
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
  <div class="admin-shell">
    <a href="#admin-main" class="skip-link">Chuyển đến nội dung</a>
    <header class="site-header">
      <div class="site-container flex flex-wrap items-center justify-between gap-3 py-4">
        <NuxtLink to="/">Petroleum Engineering</NuxtLink>
        <nav v-if="identity" aria-label="Quản trị" class="flex flex-wrap gap-2">
          <NuxtLink to="/admin/content" :aria-current-value="academic ? 'false' : 'page'" class="admin-nav">Nội dung</NuxtLink>
          <NuxtLink :to="{ path: '/admin/content', query: { scope: 'academic' } }" :aria-current-value="academic ? 'page' : 'false'" class="admin-nav">Học thuật</NuxtLink>
          <NuxtLink v-if="identity.role === 'site_admin'" to="/admin/website" class="admin-nav">Website và menu</NuxtLink>
          <NuxtLink to="/admin/media" class="admin-nav">Thư viện tệp</NuxtLink>
          <NuxtLink to="/admin/guide" class="admin-nav">Hướng dẫn sử dụng</NuxtLink>
          <button type="button" class="admin-nav" :disabled="loggingOut" @click="logout">
            {{ loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất' }}
          </button>
        </nav>
      </div>
    </header>
    <div class="site-container">
      <p v-if="identity" class="break-words pt-4 text-sm">{{ identity.site.name }} · {{ identity.role }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <main id="admin-main" tabindex="-1" class="site-container py-6 sm:py-10">
      <slot />
    </main>
  </div>
</template>
