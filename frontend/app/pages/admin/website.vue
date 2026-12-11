<script setup lang="ts">
import { emptyWebsite, safeMenuEntry } from '#shared/website'
import type { MediaAsset, WebsiteDraft, WebsiteStatus } from '#shared/website'

definePageMeta({ layout: 'admin', middleware: ['admin-auth', 'site-admin'] })
useSeoMeta({ title: 'Website và menu' })
const { request } = useAdminApi()
const form = ref<WebsiteDraft>(emptyWebsite())
const version = ref(0)
const saved = ref('')
const media = ref<MediaAsset[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const published = ref(false)
const dirty = computed(() => JSON.stringify(form.value) !== saved.value)

function setStatus(status: WebsiteStatus) {
  form.value = { ...emptyWebsite(), ...status.draft }
  saved.value = JSON.stringify(form.value)
  version.value = status.version
  published.value = status.published
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [website, library] = await Promise.all([request<WebsiteStatus>('website'), request<{ assets: MediaAsset[] }>('media')])
    media.value = library.assets.filter(asset => asset.mediaType === 'image/png')
    setStatus(website)
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    loading.value = false
  }
}

async function save(publish = false) {
  if (busy.value) return
  error.value = ''
  notice.value = ''
  if (publish && !confirm('Xuất bản cài đặt website và menu đã lưu?')) return
  if (!publish && form.value.menu?.some(entry => !safeMenuEntry(entry))) {
    error.value = 'Mỗi mục cần nhãn và một tuyến hợp lệ hoặc URL HTTPS.'
    return
  }
  busy.value = true
  try {
    const payload = { version: version.value, settings: form.value }
    const status = await (publish
      ? request<WebsiteStatus>('website/publish', 'POST', { version: version.value })
      : request<WebsiteStatus>('website', 'PATCH', payload))
    setStatus(status)
    notice.value = publish ? 'Đã xuất bản cài đặt.' : 'Đã lưu bản nháp cài đặt.'
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    busy.value = false
  }
}

function move(index: number, step: -1 | 1) {
  const menu = form.value.menu
  const target = index + step
  const entry = menu?.[index]
  const next = menu?.[target]
  if (menu && entry && next) {
    menu[index] = next
    menu[target] = entry
  }
}

onMounted(() => load())
</script>

<template>
  <section class="space-y-5">
    <h1 class="admin-heading">Website và menu</h1>
    <NuxtLink to="/admin/guide#website" class="site-text-link inline-flex min-h-11 items-center">Hướng dẫn cài đặt website</NuxtLink>
    <p v-if="loading" role="status">Đang tải cài đặt…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <button v-if="!loading && !saved" type="button" class="admin-button" @click="load">Tải lại</button>
    <form v-if="!loading && saved" class="admin-form" @submit.prevent="save()">
      <section class="admin-panel">
        <h2 class="text-xl font-semibold">Nhận diện và liên hệ</h2>
        <div class="grid min-w-0 gap-4 md:grid-cols-2">
          <label>Tên website <input v-model.trim="form.name" maxlength="100"></label>
          <label>Mô tả SEO trang chủ <input v-model.trim="form.description" maxlength="180"></label>
          <label>Tiêu đề banner <input v-model.trim="form.banner_title" maxlength="100"></label>
          <label>Nội dung banner <input v-model.trim="form.banner_text" maxlength="350"></label>
          <label>Văn bản thay thế ảnh banner <input v-model.trim="form.banner_alt" maxlength="180"></label>
          <label>Thông tin liên hệ đã duyệt <input v-model.trim="form.contact_text" maxlength="500"></label>
          <label>URL liên hệ HTTPS <input v-model.trim="form.contact_url" type="url" maxlength="2048" inputmode="url"></label>
          <label>Logo PNG
            <select v-model="form.logo_key">
              <option value="">Dùng biểu tượng mặc định</option>
              <option v-for="asset in media" :key="asset.key" :value="asset.key">{{ asset.label }}{{ asset.published ? '' : ' (riêng tư)' }}</option>
            </select>
          </label>
          <label>Ảnh banner PNG
            <select v-model="form.banner_key">
              <option value="">Không dùng ảnh banner</option>
              <option v-for="asset in media" :key="asset.key" :value="asset.key">{{ asset.label }}{{ asset.published ? '' : ' (riêng tư)' }}</option>
            </select>
          </label>
        </div>
        <NuxtLink to="/admin/media" class="site-text-link inline-flex min-h-11 items-center">Quản lý ảnh trong thư viện</NuxtLink>
      </section>

      <section class="admin-panel">
        <h2 class="text-xl font-semibold">Menu chính</h2>
        <p>Tối đa 16 mục. Dùng tuyến công khai như /research hoặc URL HTTPS. Mục ẩn không xuất hiện trên website.</p>
        <button v-if="form.menu === null" type="button" class="admin-button" @click="form.menu = []">Tạo menu riêng</button>
        <template v-else>
          <ol class="space-y-3">
            <li v-for="(entry, index) in form.menu" :key="index" class="space-y-3 rounded border border-petroleum-line p-3">
              <div class="grid min-w-0 gap-3 md:grid-cols-2">
                <label>Nhãn mục {{ index + 1 }} <input v-model.trim="entry.label" maxlength="70" required></label>
                <label>Đích mục {{ index + 1 }} <input v-model.trim="entry.target" maxlength="2048" required></label>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="!inline-flex !items-center !gap-2 pr-2">
                  <input v-model="entry.visible" type="checkbox" class="!min-h-0 !w-auto"> Hiện mục {{ index + 1 }}
                </label>
                <button type="button" class="admin-button" :disabled="index === 0" :aria-label="`Đưa mục ${index + 1} lên`" @click="move(index, -1)">Lên</button>
                <button type="button" class="admin-button" :disabled="index === form.menu.length - 1" :aria-label="`Đưa mục ${index + 1} xuống`" @click="move(index, 1)">Xuống</button>
                <button type="button" class="admin-button" :aria-label="`Xóa mục ${index + 1}`" @click="form.menu.splice(index, 1)">Xóa</button>
              </div>
            </li>
          </ol>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="admin-button" :disabled="form.menu.length >= 16"
              @click="form.menu.push({ label: '', target: '', visible: true })">Thêm mục</button>
            <button type="button" class="admin-button" @click="form.menu = null">Dùng menu mặc định</button>
          </div>
        </template>
      </section>

      <div class="flex flex-wrap gap-2">
        <button type="submit" class="admin-button" :disabled="busy">Lưu bản nháp cài đặt</button>
        <button type="button" class="admin-button" :disabled="busy || dirty || !form.name" @click="save(true)">Xuất bản cài đặt</button>
      </div>
      <p>{{ published ? 'Website đang dùng cài đặt đã xuất bản.' : 'Website đang dùng cấu hình mặc định.' }}</p>
    </form>
  </section>
</template>
