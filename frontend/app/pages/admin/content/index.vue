<script setup lang="ts">
import { kindLabels, reviewLabels } from '~/utils/academic-copy'
import { academicKinds } from '#shared/academic'
import type { ItemKind, ItemList } from '#shared/admin'

definePageMeta({ layout: 'admin', scrollToTop: false, middleware: 'admin-auth', key: route => String(route.query.scope ?? 'general') })
const academic = useRoute().query.scope === 'academic'
const scope = academic ? 'academic' : 'general'
useSeoMeta({ title: academic ? 'Học thuật' : 'Nội dung' })
const { contentPage, listFilters } = useAdminApi()
const filters = listFilters(scope)
const kinds: readonly ItemKind[] = academic ? academicKinds : ['post', 'page']
const list = ref<ItemList>()
const busy = ref(true)
const error = ref('')
useAdminFeedback(error)
const size = 50
let ticket = 0
let timer: ReturnType<typeof setTimeout>
let restore = true
let scrollFrame = 0

function display(page: ItemList) {
  list.value = page
  if (restore) {
    const y = filters.scroll
    // This page owns its scroll position. Wait for the rows to be laid out.
    scrollFrame = requestAnimationFrame(() => {
      window.scrollTo(0, y)
    })
  }
  restore = false
}

async function load() {
  const id = ++ticket
  const { query, kind, status, offset } = filters
  const filter = query.trim() || kind || status
    ? new URLSearchParams({ q: query.trim(), kind, status }).toString() : ''
  busy.value = true
  error.value = ''
  // Filtered batches can be empty even when later pages have matches.
  async function read(cached: boolean): Promise<ItemList | undefined> {
    const matches = new Map<number, ItemList['items'][number]>()
    for (let start = filter ? 0 : offset; id === ticket; start += size) {
      const source = contentPage(start, scope, filter)
      const page = cached ? source.previous() : await source.read()
      if (!page || !filter) return page
      for (const item of page.items) matches.set(item.id, item)
      const end = offset + size
      if (matches.size > end || !page.hasMore) {
        return { items: [...matches.values()].slice(offset, end), hasMore: matches.size > end }
      }
    }
  }
  try {
    const prior = await read(true)
    if (id !== ticket) return
    if (prior) display(prior)
    const page = await read(false)
    if (id !== ticket || !page) return
    if (offset && !page.items.length) {
      changePage(0)
      return
    }
    display(page)
  } catch (cause) {
    if (id !== ticket) return
    list.value = undefined
    error.value = adminError(cause)
  } finally {
    if (id === ticket) busy.value = false
  }
}

function changePage(offset: number) {
  filters.offset = offset
  list.value = undefined
  window.scrollTo(0, 0)
  void load()
}

onMounted(() => load())
watch(() => [filters.query, filters.status, filters.kind], () => {
  ++ticket
  clearTimeout(timer)
  filters.offset = 0
  list.value = undefined
  busy.value = true
  timer = setTimeout(load, 300)
})
onBeforeRouteLeave(() => { filters.scroll = window.scrollY })
onBeforeRouteUpdate(() => { filters.scroll = window.scrollY })
onBeforeUnmount(() => {
  ++ticket
  clearTimeout(timer)
  cancelAnimationFrame(scrollFrame)
})
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="admin-heading">{{ academic ? 'Học thuật' : 'Nội dung' }}</h1>
      <NuxtLink :to="{ path: '/admin/content/new', query: academic ? { scope: 'academic' } : {} }" class="admin-button">Tạo bản nháp</NuxtLink>
    </div>
    <NuxtLink v-if="academic" to="/admin/guide/hoc-thuat" class="site-text-link">Hướng dẫn duyệt minh chứng</NuxtLink>
    <NuxtLink v-else to="/admin/guide/noi-dung" class="site-text-link">Hướng dẫn tìm và lọc nội dung</NuxtLink>
    <div class="parity-filters">
      <label>Tìm theo tiêu đề, slug hoặc tóm tắt <input v-model="filters.query" type="search" maxlength="180" placeholder="Nhập từ khóa…"></label>
      <label>Trạng thái <select v-model="filters.status"><option value="">Tất cả</option><option value="published">Đã xuất bản</option><option value="draft">Bản nháp</option></select></label>
      <label>Loại <select v-model="filters.kind"><option value="">Tất cả</option><option v-for="value in kinds" :key="value" :value="value">{{ kindLabels[value] }}</option></select></label>
    </div>
    <AdminSkeleton v-if="busy && !list" />
    <div v-else-if="error">
      <p>{{ error }}</p>
      <button type="button" class="admin-button mt-3" @click="load">Tải lại</button>
    </div>
    <div v-else-if="!list?.items.length" class="admin-panel" role="status">
      <template v-if="filters.query || filters.kind || filters.status">
        <p>Không có kết quả phù hợp.</p>
        <button class="site-text-link" type="button" @click="filters.query = filters.kind = filters.status = ''">Xóa bộ lọc</button>
      </template>
      <p v-else>{{ academic ? 'Chưa có hồ sơ học thuật.' : 'Chưa có trang hoặc bài viết.' }}</p>
    </div>
    <ul v-else class="admin-results" :aria-busy="busy">
      <li v-for="item in list.items" :key="item.id">
        <div>
          <h2>{{ item.title }}</h2>
          <small>{{ kindLabels[item.kind] }}<template v-if="item.reviewState"> · {{ reviewLabels[item.reviewState] }}</template></small>
        </div>
        <span class="admin-chip" :class="{ 'is-saved': item.status === 'published' }">{{ item.status === 'published' ? 'Có bản công khai' : 'Bản nháp' }}</span>
        <time :datetime="item.updatedAt">{{ item.updatedAt?.slice(0, 10).split('-').reverse().join('/') }}</time>
        <NuxtLink :to="{ path: `/admin/content/${item.id}`, query: academic ? { scope: 'academic' } : {} }"
          class="site-text-link inline-flex min-h-11 items-center" :aria-label="`Sửa ${item.title}`">Sửa</NuxtLink>
      </li>
    </ul>
    <div v-if="list && (filters.offset || list.hasMore)" class="flex flex-wrap items-center gap-3">
      <button v-if="filters.offset" type="button" class="admin-button" :disabled="busy" @click="changePage(filters.offset - size)">Trang trước</button>
      <span>Trang {{ 1 + filters.offset / size }}</span>
      <button v-if="list.hasMore" type="button" class="admin-button" :disabled="busy" @click="changePage(filters.offset + size)">Trang sau</button>
    </div>
  </section>
</template>
