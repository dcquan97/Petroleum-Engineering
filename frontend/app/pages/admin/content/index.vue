<script setup lang="ts">
import { kindLabels, reviewLabels } from '~/utils/academic-copy'
import { filterContent } from '#shared/parity-data'
import type { ItemList } from '#shared/admin'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const route = useRoute()
const academic = computed(() => route.query.scope === 'academic')
useSeoMeta({ title: () => academic.value ? 'Học thuật' : 'Nội dung' })
const { request } = useAdminApi()
const list = ref<ItemList>()
const query = ref('')
const status = ref('')
const kind = ref('')
const visible = computed(() => filterContent(list.value?.items ?? [], query.value, status.value, kind.value))
const kinds = computed(() => [...new Set((list.value?.items ?? []).map(item => item.kind))])
const offset = ref(0)
const busy = ref(true)
const error = ref('')
let loadId = 0

async function load(nextOffset = 0) {
  const id = ++loadId
  busy.value = true
  error.value = ''
  try {
    const scope = academic.value ? 'academic' : 'general'
    const result = await request<ItemList>(`content?offset=${nextOffset}&scope=${scope}`)
    if (id !== loadId) return
    list.value = result
    offset.value = nextOffset
  } catch (cause) {
    if (id !== loadId) return
    list.value = undefined
    error.value = adminError(cause)
  } finally {
    if (id === loadId) busy.value = false
  }
}
onMounted(() => load())
watch(academic, () => { kind.value = ''; void load() })
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="admin-heading">{{ academic ? 'Học thuật' : 'Nội dung' }}</h1>
      <NuxtLink :to="{ path: '/admin/content/new', query: academic ? { scope: 'academic' } : {} }" class="admin-button">Tạo bản nháp</NuxtLink>
    </div>
    <NuxtLink v-if="academic" to="/admin/guide#hoc-thuat" class="site-text-link">Hướng dẫn duyệt minh chứng</NuxtLink>
    <NuxtLink v-else to="/admin/guide#ban-nhap" class="site-text-link">Hướng dẫn tạo và sửa bản nháp</NuxtLink>
    <div class="parity-filters">
      <label>Tìm theo tiêu đề, slug hoặc tóm tắt <input v-model="query" type="search"></label>
      <label>Trạng thái <select v-model="status"><option value="">Tất cả</option><option value="published">Đã xuất bản</option><option value="draft">Bản nháp</option></select></label>
      <label>Loại <select v-model="kind"><option value="">Tất cả</option><option v-for="value in kinds" :key="value" :value="value">{{ kindLabels[value] }}</option></select></label>
    </div>
    <p class="text-sm">Tìm kiếm và lọc trong trang danh sách hiện tại.</p>
    <p v-if="busy" role="status">Đang tải nội dung…</p>
    <div v-else-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" class="admin-button mt-3" @click="load(offset)">Tải lại</button>
    </div>
    <p v-else-if="!list?.items.length" class="admin-panel">
      {{ academic ? 'Chưa có hồ sơ học thuật.' : 'Chưa có trang hoặc bài viết.' }}
    </p>
    <p v-else-if="!visible.length" class="admin-panel" role="status">Không có nội dung phù hợp trong trang này.</p>
    <ul v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="item in visible" :key="item.id" class="admin-panel">
        <h2 class="font-semibold">{{ item.title }}</h2>
        <p>{{ kindLabels[item.kind] }} · {{ item.status === 'published' ? 'Có bản công khai' : 'Bản nháp' }}</p>
        <p v-if="item.updatedAt">Cập nhật <time :datetime="item.updatedAt">{{ item.updatedAt.slice(0, 10) }}</time></p>
        <p v-if="item.reviewState">{{ reviewLabels[item.reviewState] }}</p>
        <NuxtLink :to="{ path: `/admin/content/${item.id}`, query: academic ? { scope: 'academic' } : {} }" class="site-text-link inline-flex min-h-11 items-center">
          Sửa {{ item.title }}
        </NuxtLink>
      </li>
    </ul>
    <div v-if="!busy && list && (offset > 0 || list.hasMore)" class="flex flex-wrap gap-3">
      <button v-if="offset > 0" type="button" class="admin-button" @click="load(offset - 50)">Trang trước</button>
      <button v-if="list.hasMore" type="button" class="admin-button" @click="load(offset + 50)">Trang sau</button>
    </div>
  </section>
</template>
