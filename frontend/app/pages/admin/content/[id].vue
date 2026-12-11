<script setup lang="ts">
import { academicKinds, isAcademicKind } from '#shared/academic'
import { detailLabels, kindLabels, reviewLabels } from '~/utils/academic-copy'
import { canPublish } from '#shared/admin'
import type { ContentFields, EvidenceFields, Item, ItemKind, Revision } from '#shared/admin'
import { publicPaths } from '#shared/site-routes'

definePageMeta({ layout: 'admin', middleware: 'admin-auth', key: route => route.path })
const route = useRoute()
const id = String(route.params.id ?? '')
const academicScope = route.query.scope === 'academic'
const creating = id === 'new'
const endpoint = `content/${id}`
const { request, identity } = useAdminApi()
const item = ref<Item>()
const kind = ref<ItemKind>(academicScope ? 'faculty' : 'post')
const activeKind = computed(() => item.value?.kind ?? kind.value)
const academicKind = computed(() => isAcademicKind(activeKind.value) ? activeKind.value : undefined)
const listLocation = computed(() => ({ path: '/admin/content', query: academicScope || academicKind.value ? { scope: 'academic' } : {} }))
const evidence = reactive<EvidenceFields>({ academicDetail: '', evidenceSource: '', sourceUrl: '' })
const slug = ref('')
const form = reactive<ContentFields>({ title: '', summary: '', body: '' })
const preview = ref<Item>()
const revisions = ref<Revision[]>()
const working = ref(false)
const loading = ref(!creating)
const error = ref('')
const notice = ref('')
const dirty = computed(() => item.value && (
  item.value.title !== form.title || item.value.summary !== form.summary || item.value.body !== form.body
  || (academicKind.value && (
    item.value.academicDetail !== evidence.academicDetail
    || item.value.evidenceSource !== evidence.evidenceSource || item.value.sourceUrl !== evidence.sourceUrl
  ))
))
const canPublishItem = computed(() => canPublish(identity.value?.role))
const workflowNotices: Record<string, string> = {
  publish: 'Đã xuất bản.',
  unpublish: 'Đã gỡ xuất bản.',
  submit_review: 'Đã gửi duyệt minh chứng.',
  approve_review: 'Đã duyệt minh chứng.',
  return_review: 'Đã trả về bản nháp.',
}

useSeoMeta({ title: creating ? 'Tạo bản nháp' : 'Sửa nội dung' })

function setItem(value: Item) {
  item.value = value
  form.title = value.title
  form.summary = value.summary
  form.body = value.body
  evidence.academicDetail = value.academicDetail ?? ''
  evidence.evidenceSource = value.evidenceSource ?? ''
  evidence.sourceUrl = value.sourceUrl ?? ''
  preview.value = undefined
  revisions.value = undefined
}

async function run(action: () => Promise<void>) {
  if (working.value) return
  working.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    working.value = false
  }
}

function load() {
  return run(async () => {
    try {
      setItem((await request<{ item: Item }>(endpoint)).item)
    } finally {
      loading.value = false
    }
  })
}

function save() {
  return run(async () => {
    const fields = academicKind.value
      ? { ...form, academic_detail: evidence.academicDetail, evidence_source: evidence.evidenceSource, source_url: evidence.sourceUrl }
      : { ...form }
    if (creating) {
      const data = await request<{ item: Item }>('content', 'POST', { item: { ...fields, kind: kind.value, slug: slug.value } })
      await navigateTo({ path: `/admin/content/${data.item.id}`, query: listLocation.value.query })
    } else if (item.value) {
      const data = await request<{ item: Item }>(endpoint, 'PATCH', { item: fields, version: item.value.version })
      setItem(data.item)
      notice.value = 'Đã lưu bản nháp.'
    }
  })
}

function workflow(action: string, confirmation: string) {
  if (!item.value || !confirm(confirmation)) return
  return run(async () => {
    const data = await request<{ item: Item }>(`${endpoint}/${action}`, 'POST', { version: item.value?.version })
    setItem(data.item)
    notice.value = workflowNotices[action] ?? 'Đã khôi phục vào bản nháp.'
  })
}

function archive() {
  if (!item.value || !confirm('Xóa bản nháp khỏi danh sách?')) return
  return run(async () => {
    await request(endpoint, 'DELETE', { version: item.value?.version })
    await navigateTo(listLocation.value)
  })
}

function showPreview() {
  return run(async () => {
    preview.value = (await request<{ item: Item }>(`${endpoint}/preview`)).item
  })
}

function showRevisions() {
  return run(async () => {
    revisions.value = (await request<{ revisions: Revision[] }>(`${endpoint}/revisions`)).revisions
  })
}

onMounted(() => { if (!creating) void load() })
</script>

<template>
  <section class="space-y-5">
    <NuxtLink :to="listLocation" class="site-text-link">Quay lại nội dung</NuxtLink>
    <h1 class="admin-heading">{{ creating ? 'Tạo bản nháp' : 'Sửa nội dung' }}</h1>
    <NuxtLink v-if="academicKind" to="/admin/guide#hoc-thuat" class="site-text-link">Hướng dẫn duyệt minh chứng</NuxtLink>
    <NuxtLink v-else to="/admin/guide#ban-nhap" class="site-text-link">Hướng dẫn biên tập</NuxtLink>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="loading" role="status">Đang tải…</p>
    <button v-else-if="!creating && !item" class="admin-button" type="button" @click="load">Tải lại</button>

    <div v-if="creating || item" class="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <form class="admin-panel admin-form" @submit.prevent="save">
        <template v-if="creating">
          <label>Loại nội dung
            <select v-model="kind" @change="slug = ''">
              <option value="post">Bài viết</option>
              <option value="page">Trang</option>
              <option v-for="option in academicKinds" :key="option" :value="option">{{ kindLabels[option] }}</option>
            </select>
          </label>
          <label v-if="kind === 'page'">Trang công khai
            <select v-model="slug" required>
              <option value="" disabled>Chọn trang</option>
              <option v-for="(path, key) in publicPaths" :key="key" :value="key">{{ path }}</option>
            </select>
          </label>
          <label v-else>{{ academicKind ? 'Slug hồ sơ học thuật' : 'Slug bài viết' }}
            <input v-model.trim="slug" required maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" autocapitalize="none">
          </label>
        </template>
        <p v-if="item">{{ kindLabels[item.kind] }} · {{ item.slug }}</p>
        <label>Tiêu đề <input v-model="form.title" required maxlength="180"></label>
        <label>Tóm tắt <textarea v-model="form.summary" rows="3" maxlength="700" /></label>
        <label>Nội dung văn bản <textarea v-model="form.body" rows="12" :maxlength="academicKind ? 3000 : 24000" /></label>
        <template v-if="academicKind">
          <label>{{ detailLabels[academicKind] }} <input v-model="evidence.academicDetail" maxlength="180"></label>
          <label>Tên nguồn minh chứng <input v-model="evidence.evidenceSource" maxlength="180"></label>
          <label>URL minh chứng (HTTPS)
            <input v-model.trim="evidence.sourceUrl" type="url" inputmode="url" maxlength="2048" autocapitalize="none">
          </label>
          <p class="text-sm">Có thể lưu nháp khi thiếu minh chứng. Cần tóm tắt, nội dung và nguồn có URL HTTPS trước khi gửi duyệt.</p>
        </template>
        <p class="text-sm">Dùng một dòng trống giữa các đoạn. Tối đa 30 đoạn, mỗi đoạn 3.000 ký tự.</p>
        <button class="admin-button" type="submit" :disabled="working">Lưu bản nháp</button>
      </form>

      <div v-if="item" class="admin-panel">
        <h2 class="text-xl font-semibold">Quy trình</h2>
        <p>{{ item.status === 'published' ? 'Có bản công khai. Bản công khai chỉ đổi khi xuất bản lại.' : 'Bản nháp chưa công khai.' }}</p>
        <p v-if="item.reviewState">{{ reviewLabels[item.reviewState] }}</p>
        <p v-if="item.reviewedAt && item.reviewerId" class="text-sm">
          Duyệt lúc {{ item.reviewedAt }} · ID người duyệt {{ item.reviewerId }}
        </p>
        <p v-if="dirty">Lưu phần đang sửa trước khi dùng các thao tác dưới đây.</p>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="admin-button" :disabled="working || dirty" @click="showPreview">Xem trước</button>
          <button type="button" class="admin-button" :disabled="working" @click="showRevisions">Lịch sử phiên bản</button>
          <button v-if="item.reviewState === 'draft'" type="button" class="admin-button" :disabled="working || dirty"
            @click="workflow('submit_review', 'Gửi bản nháp và minh chứng hiện tại để duyệt?')">Gửi duyệt</button>
          <button v-if="canPublishItem && item.reviewState === 'pending'" type="button" class="admin-button" :disabled="working || dirty"
            @click="workflow('approve_review', 'Xác nhận đã đối chiếu nội dung với nguồn và chấp thuận?')">Duyệt minh chứng</button>
          <button v-if="canPublishItem && item.reviewState === 'pending'" type="button" class="admin-button" :disabled="working || dirty"
            @click="workflow('return_review', 'Trả hồ sơ về bản nháp để bổ sung?')">Trả về bản nháp</button>
          <button v-if="canPublishItem && (!academicKind || item.reviewState === 'approved')" type="button" class="admin-button" :disabled="working || dirty"
            @click="workflow('publish', 'Xác nhận nội dung đã được duyệt và sẵn sàng công khai?')">
            {{ item.status === 'published' ? 'Xuất bản lại' : 'Xuất bản' }}
          </button>
          <button v-if="canPublishItem && item.status === 'published'" type="button" class="admin-button" :disabled="working || dirty"
            @click="workflow('unpublish', 'Gỡ phiên bản công khai?')">Gỡ xuất bản</button>
          <button v-if="item.status === 'draft'" type="button" class="admin-button" :disabled="working || dirty" @click="archive">
            Xóa bản nháp
          </button>
        </div>
        <NuxtLink to="/admin/guide#xuat-ban" class="site-text-link">Hướng dẫn duyệt và xuất bản</NuxtLink>
      </div>
    </div>

    <article v-if="preview" class="admin-panel">
      <h2 class="text-xl font-semibold">Xem trước bản nháp riêng tư</h2>
      <h3 class="font-semibold">{{ preview.title }}</h3>
      <p>{{ preview.summary }}</p>
      <p class="whitespace-pre-wrap">{{ preview.body }}</p>
      <p v-if="preview.evidenceSource">Nguồn minh chứng: {{ preview.evidenceSource }}</p>
      <p v-if="preview.sourceUrl">{{ preview.sourceUrl }}</p>
    </article>

    <section v-if="revisions" class="admin-panel">
      <h2 class="text-xl font-semibold">Lịch sử phiên bản</h2>
      <p v-if="!revisions.length">Chưa có phiên bản đã ghi.</p>
      <ul class="grid gap-3">
        <li v-for="revision in revisions" :key="revision.id" class="min-w-0 rounded border border-petroleum-line p-3">
          <details>
            <summary>{{ revision.snapshot.title }} · {{ revision.action }} · #{{ revision.id }}</summary>
            <p class="text-sm">{{ revision.createdAt }} · ID người thực hiện {{ revision.actorId }}</p>
            <p>{{ revision.snapshot.summary }}</p>
            <p class="whitespace-pre-wrap">{{ revision.snapshot.body }}</p>
            <p v-if="revision.snapshot.evidence_source">Nguồn minh chứng: {{ revision.snapshot.evidence_source }}</p>
            <p v-if="revision.snapshot.source_url">{{ revision.snapshot.source_url }}</p>
            <button type="button" class="admin-button mt-3" :disabled="working || dirty"
              @click="workflow(`revisions/${revision.id}/restore`, 'Thay bản nháp hiện tại bằng phiên bản này?')">
              Khôi phục vào bản nháp
            </button>
          </details>
        </li>
      </ul>
    </section>
  </section>
</template>
