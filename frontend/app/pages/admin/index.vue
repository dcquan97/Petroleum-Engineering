<script setup lang="ts">
import type { ItemList } from '#shared/admin'
import { fetchDashboardItems, summariseDashboard } from '#shared/parity-data'
import { kindLabels } from '~/utils/academic-copy'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { request } = useAdminApi()
const data = ref<Awaited<ReturnType<typeof fetchDashboardItems>>>()
const busy = ref(true)
const error = ref('')
const dashboard = computed(() => data.value ? summariseDashboard(data.value.items, new Date()) : undefined)
const maxCount = computed(() => Math.max(1, ...(dashboard.value?.months.map(month => month.count) ?? [])))

async function load() {
  busy.value = true
  error.value = ''
  data.value = undefined
  try {
    data.value = await fetchDashboardItems(offset => request<ItemList>(`content?offset=${offset}&scope=general`))
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    busy.value = false
  }
}

onMounted(() => { void load() })
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="admin-heading">Tổng quan</h1>
      <NuxtLink to="/admin/content/new" class="admin-button">Bài viết mới</NuxtLink>
    </div>
    <p v-if="busy" role="status">Đang tải tổng quan…</p>
    <div v-else-if="error" class="admin-panel">
      <p role="alert">{{ error }}</p>
      <button type="button" class="admin-button" @click="load">Tải lại</button>
    </div>
    <template v-else-if="dashboard">
      <p v-if="data?.limited" class="site-note">Số liệu dựa trên tối đa 250 mục đã tải.</p>
      <dl class="admin-kpis">
        <div class="admin-panel"><dt>Tổng bài viết</dt><dd>{{ dashboard.posts }}</dd></div>
        <div class="admin-panel"><dt>Đã xuất bản</dt><dd>{{ dashboard.published }}</dd></div>
        <div class="admin-panel"><dt>Bản nháp</dt><dd>{{ dashboard.drafts }}</dd></div>
        <div class="admin-panel"><dt>Trang</dt><dd>{{ dashboard.pages }}</dd></div>
      </dl>
      <div class="admin-dashboard-columns">
        <section class="admin-panel">
          <h2>Bài viết theo tháng cập nhật</h2>
          <ul class="dashboard-chart" aria-label="Số bài viết theo tháng cập nhật gần nhất">
            <li v-for="month in dashboard.months" :key="month.key">
              <span class="chart-bar" aria-hidden="true" :style="{ height: `${month.count / maxCount * 100}%` }" />
              <time :datetime="month.key">{{ month.key.slice(5) }}</time><strong>{{ month.count }}</strong>
            </li>
          </ul>
        </section>
        <section class="admin-panel">
          <h2>Theo loại</h2>
          <dl class="dashboard-types">
            <div><dt>Bài viết</dt><dd>{{ dashboard.posts }}</dd></div>
            <div><dt>Trang</dt><dd>{{ dashboard.pages }}</dd></div>
          </dl>
        </section>
      </div>
      <section class="admin-panel">
        <h2>Cập nhật gần đây</h2>
        <p v-if="!dashboard.recent.length">Chưa có nội dung đã cập nhật.</p>
        <ul v-else class="admin-recent">
          <li v-for="item in dashboard.recent" :key="item.id">
            <NuxtLink :to="`/admin/content/${item.id}`" class="site-text-link">{{ item.title }}</NuxtLink>
            <span>{{ kindLabels[item.kind] }}</span>
            <time :datetime="item.updatedAt">{{ item.updatedAt?.slice(0, 10) }}</time>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>
