<script setup lang="ts">
import { canPublish } from '#shared/admin'
import type { ContentFields, Item, Revision } from '#shared/admin'
import { publicPaths } from '~~/lib/site-routes'
import type { PublicPage } from '~~/lib/site-routes'
import { pageParagraphs, parseVisualLayout, validPageText } from '~~/lib/visual-page'
import type { PageText, VisualLayout } from '~~/lib/visual-page'
import type { MediaAsset } from '#shared/website'
import { navigationLabels } from '~/utils/parity-copy'
import { defaultLayout, defaultPageFields } from '~/utils/visual-page-copy'
import { pagePreview } from '~/utils/visual-preview'
import type { FixedPageResponse } from '~/utils/visual-preview'

const props = defineProps<{ slug: PublicPage }>()
const slug = props.slug
const { identity, request } = useAdminApi()
const form = ref<ContentFields>(defaultPageFields(slug))
const layout = ref<VisualLayout>(defaultLayout(slug))
const item = ref<Item | null>(null)
const snapshot = ref<ReturnType<typeof pagePreview>>()
const media = ref<MediaAsset[]>([])
const revisions = ref<Revision[]>()
const selectedRevision = ref<number>()
const saved = ref('')
const working = ref(false)
const archived = ref(false)
const error = ref('')
const notice = ref('')
useAdminFeedback(error, notice)
const mode = ref<'draft' | 'published'>('draft')
const fingerprint = () => JSON.stringify([form.value, layout.value])
const dirty = computed(() => !!saved.value && fingerprint() !== saved.value)
const active = useVisualEditor(dirty, working)
const fixedEndpoint = `pages/${slug}`
const draft = computed<PageText>(() => ({
  title: form.value.title, summary: form.value.summary, paragraphs: pageParagraphs(form.value.body),
  visualLayout: !item.value || item.value.visualLayout || dirty.value ? layout.value : undefined,
}))
const preview = computed(() => mode.value === 'published' ? (snapshot.value?.page ?? null) : draft.value)

function accept(value: Item | null) {
  item.value = value
  form.value = value ? { title: value.title, summary: value.summary, body: value.body } : defaultPageFields(slug)
  layout.value = parseVisualLayout(value?.visualLayout, slug) ?? defaultLayout(slug)
  saved.value = fingerprint()
  revisions.value = undefined
  selectedRevision.value = undefined
}

async function run(action: () => Promise<void>) {
  if (!active.value || working.value) return
  working.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
  } catch (cause) {
    if (active.value) error.value = adminError(cause)
  } finally {
    working.value = false
  }
}

function load() {
  if (dirty.value && !window.confirm('Tải bản đã lưu và bỏ các thay đổi hiện tại?')) return
  return run(async () => {
    const results = await Promise.allSettled([
      request<FixedPageResponse>(fixedEndpoint),
      request<{ assets: MediaAsset[] }>('media'),
    ] as const)
    if (!active.value) return
    const [pageResult, mediaResult] = results
    if (pageResult.status === 'rejected') throw pageResult.reason
    if (mediaResult.status === 'fulfilled') media.value = mediaResult.value.assets.filter(asset => asset.mediaType === 'image/png')
    else error.value = 'Chưa tải được thư viện PNG. Hãy thử tải lại trang.'
    const data = pageResult.value
    archived.value = data.archived
    snapshot.value = pagePreview(slug, data)
    accept(data.item)
  })
}

function save() {
  return run(async () => {
    const valid = parseVisualLayout(layout.value, slug)
    if (!validPageText(form.value) || !valid) {
      error.value = 'Kiểm tra tiêu đề, số đoạn, ảnh và đích liên kết HTTPS hoặc tuyến công khai.'
      return
    }
    const prior = item.value
    const fields = { ...form.value, visual_layout: valid }
    const response = prior
      ? await request<{ item: Item }>(`content/${prior.id}`, 'PATCH', { item: fields, version: prior.version })
      : await request<{ item: Item }>('content', 'POST', { item: { ...fields, kind: 'page', slug } })
    if (!active.value) return
    accept(response.item)
    notice.value = 'Đã lưu bản nháp.'
  })
}

function workflow(action: string, prompt: string) {
  const prior = item.value
  if (!prior || dirty.value || !window.confirm(prompt)) return
  return run(async () => {
    const endpoint = action === 'recover' ? `${fixedEndpoint}/recover` : `content/${prior.id}/${action}`
    const response = await request<{ item: Item }>(endpoint, 'POST', { version: prior.version })
    if (!active.value) return
    accept(response.item)
    if (action === 'recover') archived.value = false
    notice.value = action === 'publish' ? 'Đã xuất bản.'
      : action === 'unpublish' ? 'Đã gỡ xuất bản.' : 'Đã khôi phục vào bản nháp.'
    if (action === 'publish' || action === 'unpublish') {
      snapshot.value = undefined
      try {
        const data = await request<FixedPageResponse>(fixedEndpoint)
        if (active.value) snapshot.value = pagePreview(slug, data)
      } catch {
        if (active.value) error.value = 'Đã lưu thay đổi công khai, nhưng chưa tải lại được khung xem trước. Hãy tải lại trang để kiểm tra.'
      }
    }
  })
}

function loadRevisions() {
  const id = item.value?.id
  if (!id) return
  return run(async () => {
    const response = await request<{ revisions: Revision[] }>(`content/${id}/revisions`)
    if (active.value) {
      revisions.value = response.revisions
      notice.value = 'Đã tải lịch sử phiên bản.'
    }
  })
}

watch(active, (current) => {
  if (current) return
  accept(null)
  snapshot.value = undefined
  media.value = []
}, { flush: 'sync' })
onMounted(load)
</script>

<template>
  <section class="space-y-4">
    <NuxtLink to="/admin/pages" class="site-text-link">Quản lý trang</NuxtLink>
    <h1 class="admin-heading">Sửa trang {{ navigationLabels[slug] }}</h1>
    <p>{{ publicPaths[slug] }}</p>
    <p v-if="!active" role="status">Cần phiên còn hiệu lực. <NuxtLink to="/admin/login" class="site-text-link">Đăng nhập</NuxtLink></p>
    <template v-else>
      <p v-if="error">{{ error }}</p>
      <p v-if="notice">{{ notice }}</p>
      <p v-if="working" role="status">Đang xử lý…</p>
      <button v-if="!working && !saved" type="button" class="admin-button" @click="load">Thử lại</button>
      <div v-if="archived" class="admin-panel space-y-3">
        <p>Trang có bản nháp đã lưu trữ. Khôi phục bản đó để tiếp tục sửa.</p>
        <button type="button" class="admin-button" :disabled="working" @click="workflow('recover', 'Khôi phục bản nháp đã lưu trữ?')">Khôi phục trang</button>
        <button type="button" class="admin-button" :disabled="working" @click="load">Tải lại bản đã lưu</button>
      </div>
      <div v-else-if="saved" class="visual-workspace">
        <form class="admin-form" @submit.prevent="save">
          <fieldset :disabled="working" class="min-w-0 space-y-4">
            <div class="admin-panel space-y-3">
              <label>{{ slug === 'home' ? 'Tiêu đề hero' : 'Tiêu đề đầu trang' }} <input v-model="form.title" maxlength="180" required></label>
              <label>Mô tả <textarea v-model="form.summary" maxlength="700" rows="3" /></label>
              <label>Nội dung bổ sung <textarea v-model="form.body" maxlength="24000" rows="8" /></label>
              <p>Dùng dòng trống để tách đoạn. Trình sửa hiển thị nội dung dưới dạng văn bản.</p>
              <label v-if="slug !== 'home'" class="!inline-flex !items-center !gap-2">
                <input v-model="layout.bodyVisible" type="checkbox" class="!min-h-0 !w-auto"> Hiện nội dung bổ sung
              </label>
            </div>
            <VisualHomeFields v-if="layout.home" v-model="layout.home" :media="media" />
            <div class="flex flex-wrap items-center gap-2">
              <button class="admin-button" type="submit" :disabled="!!item?.visualLayout && !dirty">Lưu bản nháp</button>
              <button class="admin-button" type="button" @click="load">Tải lại bản đã lưu</button>
            </div>
            <p v-if="dirty">Có thay đổi chưa lưu.</p>
            <div v-if="item" class="admin-panel space-y-3">
              <p>{{ item.status === 'published' ? 'Đã có bản công khai' : 'Chưa xuất bản' }} · Phiên bản {{ item.version }}</p>
              <div class="flex flex-wrap gap-2">
                <button v-if="canPublish(identity?.role)" class="admin-button" type="button"
                  :disabled="dirty" @click="workflow('publish', 'Xuất bản bản nháp đã lưu?')">Xuất bản</button>
                <button v-if="canPublish(identity?.role) && item.status === 'published'" class="admin-button" type="button"
                  :disabled="dirty" @click="workflow('unpublish', 'Gỡ bản công khai của trang này?')">Gỡ xuất bản</button>
                <button class="admin-button" type="button" @click="loadRevisions">Lịch sử phiên bản</button>
              </div>
              <template v-if="revisions">
                <label>Phiên bản cần khôi phục
                  <select v-model="selectedRevision">
                    <option :value="undefined">Chọn phiên bản</option>
                    <option v-for="revision in revisions" :key="revision.id" :value="revision.id">{{ revision.snapshot.title }} · {{ revision.action }} · {{ revision.createdAt }}</option>
                  </select>
                </label>
                <button class="admin-button" type="button" :disabled="dirty || !selectedRevision"
                  @click="workflow(`revisions/${selectedRevision}/restore`, 'Khôi phục phiên bản vào bản nháp?')">Khôi phục vào bản nháp</button>
              </template>
            </div>
          </fieldset>
        </form>
        <div class="visual-preview space-y-3">
          <label>Phiên bản xem trước
            <select v-model="mode" class="admin-button">
              <option value="draft">Bản đang chỉnh sửa</option>
              <option value="published">Bản đã xuất bản</option>
            </select>
          </label>
          <p v-if="mode === 'published' && snapshot && !snapshot.page">Trang đang dùng nội dung mặc định.</p>
          <p v-if="mode === 'published' && !snapshot">Chưa tải được bản đã xuất bản. Dùng nút tải lại để thử lại.</p>
          <VisualSitePreview v-else :section="slug" :page="preview" :website="snapshot?.website ?? null" :listing="snapshot?.listing" :media="media" />
        </div>
      </div>
    </template>
  </section>
</template>
