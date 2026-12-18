<script setup lang="ts">
import { publicPages, publicPaths } from '~~/lib/site-routes'
import type { PublicPage } from '~~/lib/site-routes'
import { navigationLabels } from '~/utils/parity-copy'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
useSeoMeta({ title: 'Quản lý trang' })

const { request, peek, generation, identity } = useAdminApi()
const statuses = ref<Partial<Record<PublicPage, 'draft' | 'published' | 'archived'>>>()
const statusLabels = { draft: 'Bản nháp', published: 'Đã xuất bản', archived: 'Đã lưu trữ' }
const loading = ref(true)
const error = ref('')
useAdminFeedback(error)
let mounted = false

function label(slug: PublicPage) {
  const status = statuses.value?.[slug]
  return status ? statusLabels[status] : 'Chưa có bản nháp'
}

async function load() {
  const session = generation.value
  statuses.value = peek<{ pages: typeof statuses.value }>('pages')?.pages
  loading.value = !statuses.value
  error.value = ''
  try {
    const result = await request<{ pages: typeof statuses.value }>('pages')
    if (mounted && session === generation.value) statuses.value = result.pages
  } catch (cause) {
    if (mounted) {
      statuses.value = undefined
      error.value = adminError(cause)
    }
  } finally {
    if (mounted) loading.value = false
  }
}

watch(generation, () => { statuses.value = undefined }, { flush: 'sync' })
onMounted(() => { mounted = true; void load() })
onBeforeUnmount(() => { mounted = false })
</script>

<template>
  <section class="space-y-5">
    <h1 class="admin-heading">Quản lý trang</h1>
    <NuxtLink class="site-text-link" to="/admin/guide/quan-ly-trang">Hướng dẫn chỉnh sửa trang</NuxtLink>
    <AdminSkeleton v-if="loading" />
    <p v-else-if="!identity">Phiên đã hết hạn. <NuxtLink to="/admin/login">Đăng nhập</NuxtLink></p>
    <div v-else-if="error" class="space-y-2">
      <p>{{ error }}</p>
      <button type="button" class="admin-button" @click="load">Thử lại</button>
    </div>
    <ul v-else class="site-grid">
      <li v-for="slug in publicPages" :key="slug" class="admin-panel">
        <h2 class="text-xl font-semibold">
          <NuxtLink v-if="identity" :to="'/admin/pages/' + slug" class="site-text-link">{{ navigationLabels[slug] }}</NuxtLink>
          <template v-else>{{ navigationLabels[slug] }}</template>
        </h2>
        <p>{{ publicPaths[slug] }}</p>
        <p v-if="statuses">{{ label(slug) }}</p>
      </li>
    </ul>
  </section>
</template>
