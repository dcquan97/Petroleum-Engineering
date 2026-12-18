<script setup lang="ts">
import { publicPages } from '~~/lib/site-routes'
import type { PublicPage } from '~~/lib/site-routes'
import { navigationLabels } from '~/utils/parity-copy'
import { pagePreview } from '~/utils/visual-preview'
import type { FixedPageResponse } from '~/utils/visual-preview'
import { emptyWebsite, safeMenuEntry } from '#shared/website'
import type { MediaAsset, WebsiteDraft, WebsiteStatus } from '#shared/website'

definePageMeta({ layout: 'admin', middleware: ['admin-auth', 'site-admin'] })
useSeoMeta({ title: 'Website và menu' })
const { request, peek } = useAdminApi()
const form = ref<WebsiteDraft>(emptyWebsite())
const version = ref(0)
const saved = ref('')
const media = ref<MediaAsset[]>([])
const loading = ref(true)
const mediaLoading = ref(true)
const mediaError = ref('')
const refreshing = ref(false)
const missingImage = (key: string) => key && !media.value.some(asset => asset.key === key)
const busy = ref(false)
const error = ref('')
const notice = ref('')
useAdminFeedback(error, notice)
const published = ref(false)
const publishedSettings = ref<WebsiteDraft | null>(null)
const dirty = computed(() => !!saved.value && JSON.stringify(form.value) !== saved.value)
const active = useVisualEditor(dirty, busy)
const section = ref<PublicPage>('home')
const mode = ref<'draft' | 'published'>('draft')
const selectedWebsite = computed(() => mode.value === 'draft' ? form.value : publishedSettings.value)
const preview = ref<ReturnType<typeof pagePreview>>()
const previewError = ref('')
const previewLoading = ref(false)
let watchRequest = 0

async function loadPreview() {
  const slug = section.value
  const started = ++watchRequest
  preview.value = undefined
  previewError.value = ''
  if (!active.value) return
  previewLoading.value = true
  try {
    const response = await request<FixedPageResponse>(`pages/${slug}`)
    if (active.value && started === watchRequest) preview.value = pagePreview(slug, response)
  } catch (cause) {
    if (active.value && started === watchRequest) previewError.value = adminError(cause)
  } finally {
    if (active.value && started === watchRequest) previewLoading.value = false
  }
}
watch([active, section], loadPreview)
watch(active, (current) => {
  if (current) return
  form.value = emptyWebsite()
  publishedSettings.value = null
  saved.value = ''
  media.value = []
  preview.value = undefined
}, { flush: 'sync' })

function setStatus(status: WebsiteStatus) {
  form.value = { ...emptyWebsite(), ...status.draft }
  saved.value = JSON.stringify(form.value)
  version.value = status.version
  published.value = status.published
  publishedSettings.value = status.publishedSettings ?? null
}

async function loadMedia() {
  mediaLoading.value = true
  mediaError.value = ''
  try {
    const library = await request<{ assets: MediaAsset[] }>('media')
    if (active.value) media.value = library.assets.filter(asset => asset.mediaType === 'image/png')
  } catch (cause) {
    if (active.value) mediaError.value = adminError(cause)
  } finally {
    mediaLoading.value = false
  }
}

async function load() {
  if (!active.value || busy.value) return
  if (dirty.value && !window.confirm('Tải bản đã lưu và bỏ các thay đổi hiện tại?')) return
  const cached = !saved.value && peek<WebsiteStatus>('website')
  if (cached) setStatus(cached)
  refreshing.value = true
  loading.value = !cached
  error.value = ''
  notice.value = ''
  try {
    const website = await request<WebsiteStatus>('website')
    if (!active.value) return
    if (cached && dirty.value) {
      if (version.value !== website.version) error.value = 'Đã có bản mới. Sao chép phần đang sửa trước khi tải lại.'
      return
    }
    setStatus(website)
  } catch (cause) {
    if (!active.value) return
    if ((cause as { statusCode?: number }).statusCode === 403) saved.value = ''
    error.value = adminError(cause)
  } finally {
    refreshing.value = false
    loading.value = false
  }
}

async function save(publish = false) {
  if (busy.value || refreshing.value || !active.value || (publish && dirty.value)) return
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
    if (!active.value) return
    setStatus(status)
    notice.value = publish ? 'Đã xuất bản cài đặt.' : 'Đã lưu bản nháp cài đặt.'
  } catch (cause) {
    if (active.value) error.value = adminError(cause)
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

onMounted(() => {
  void load()
  void loadMedia()
})
</script>

<template>
  <section class="space-y-5">
    <h1 class="admin-heading">Website và menu</h1>
    <NuxtLink to="/admin/guide/website" class="site-text-link inline-flex min-h-11 items-center">Hướng dẫn cài đặt website</NuxtLink>
    <p v-if="!active && !loading" role="status">Cần phiên site admin còn hiệu lực. <NuxtLink to="/admin/login" class="site-text-link">Đăng nhập</NuxtLink></p>
    <AdminSkeleton v-if="loading" />
    <p v-if="error">{{ error }}</p>
    <p v-if="notice">{{ notice }}</p>
    <button v-if="active && !loading && !saved" type="button" class="admin-button" @click="load">Tải lại</button>
    <div v-if="active && !loading && saved" class="visual-workspace">
      <form class="admin-form" @submit.prevent="save()">
        <fieldset :disabled="busy" class="min-w-0 space-y-4">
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
              <select v-model="form.logo_key" :disabled="mediaLoading || !!mediaError">
                <option v-if="missingImage(form.logo_key)" :value="form.logo_key" disabled>Giữ ảnh hiện tại</option>
                <option value="">Dùng biểu tượng mặc định</option>
                <option v-for="asset in media" :key="asset.key" :value="asset.key">{{ asset.label }}{{ asset.published ? '' : ' (riêng tư)' }}</option>
              </select>
            </label>
            <label>Ảnh banner PNG
              <select v-model="form.banner_key" :disabled="mediaLoading || !!mediaError">
                <option v-if="missingImage(form.banner_key)" :value="form.banner_key" disabled>Giữ ảnh hiện tại</option>
                <option value="">Không dùng ảnh banner</option>
                <option v-for="asset in media" :key="asset.key" :value="asset.key">{{ asset.label }}{{ asset.published ? '' : ' (riêng tư)' }}</option>
              </select>
            </label>
          </div>
          <p v-if="mediaLoading" class="text-sm" aria-live="polite">Đang cập nhật danh sách ảnh…</p>
          <div v-if="mediaError">
            <p role="alert">Chưa tải được ảnh. {{ mediaError }}</p>
            <button class="admin-button" type="button" @click="loadMedia">Thử tải lại ảnh</button>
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
          <button type="submit" class="admin-button" :disabled="busy || refreshing">Lưu bản nháp cài đặt</button>
          <button type="button" class="admin-button" :disabled="busy || refreshing || dirty || !form.name" @click="save(true)">Xuất bản cài đặt</button>
          <button type="button" class="admin-button" :disabled="busy || refreshing" @click="load">Tải lại bản đã lưu</button>
        </div>
        <p>{{ published ? 'Website đang dùng cài đặt đã xuất bản.' : 'Website đang dùng cấu hình mặc định.' }}</p>
        <p v-if="dirty">Có thay đổi chưa lưu.</p>
        </fieldset>
      </form>
      <ClientOnly>
        <div class="visual-preview space-y-3">
          <div class="flex flex-wrap gap-3">
            <label>Trang xem trước
              <select v-model="section" class="admin-button">
                <option v-for="slug in publicPages" :key="slug" :value="slug">{{ navigationLabels[slug] }}</option>
              </select>
            </label>
            <label>Cài đặt xem trước
              <select v-model="mode" class="admin-button">
                <option value="draft">Bản đang chỉnh sửa</option>
                <option value="published">Bản đã xuất bản</option>
              </select>
            </label>
          </div>
          <p v-if="previewLoading" role="status">Đang tải nội dung theo site…</p>
          <div v-else-if="previewError" class="space-y-2">
            <p role="alert">{{ previewError }}</p>
            <button type="button" class="admin-button" @click="loadPreview">Tải lại xem trước</button>
          </div>
          <template v-else-if="preview">
            <p v-if="section === 'home' && selectedWebsite?.description"><strong>Mô tả SEO:</strong> {{ selectedWebsite.description }}</p>
            <VisualSitePreview :section="section" :page="preview.page" :website="selectedWebsite" :listing="preview.listing" :media="media" />
          </template>
        </div>
      </ClientOnly>
    </div>
  </section>
</template>
