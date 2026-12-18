<script setup lang="ts">
import { academicKinds, isAcademicKind } from '#shared/academic'
import { detailLabels, kindLabels, reviewLabels } from '~/utils/academic-copy'
import { canPublish } from '#shared/admin'
import type { ContentFields, EvidenceFields, Item, ItemKind, Revision } from '#shared/admin'
import { articleFromPlainText, articlePlainText, articleSeoDescriptionLimit, articleSeoTitleLimit, articleSlug, articleWordCount, parseArticleDocument } from '~~/lib/article-document'
import type { ArticleDocument, ArticleImage, ArticleSeo } from '~~/lib/article-document'
import { articlePreviewParagraphs } from '~~/lib/article-preview'
import { mediaPath } from '#shared/website'
import type { MediaAsset } from '#shared/website'
import { articleMatchesPublished } from '~~/lib/admin-public-article'
import type { PostResult } from '#shared/public-content'
import { postPath, publicPaths } from '~~/lib/site-routes'

definePageMeta({ layout: 'admin', middleware: 'admin-auth', key: route => route.path + String(route.query.scope ?? '') })
const route = useRoute()
const id = String(route.params.id ?? '')
const academicScope = route.query.scope === 'academic'
const creating = id === 'new'
const endpoint = `content/${id}`
const { request, identity, generation } = useAdminApi()
const item = ref<Item>()
const kind = ref<ItemKind>(academicScope ? 'faculty' : 'post')
const activeKind = computed(() => item.value?.kind ?? kind.value)
const academicKind = computed(() => isAcademicKind(activeKind.value) ? activeKind.value : undefined)
const listLocation = computed(() => ({ path: '/admin/content', query: academicScope || academicKind.value ? { scope: 'academic' } : {} }))
const evidence = reactive<EvidenceFields>({ academicDetail: '', evidenceSource: '', sourceUrl: '' })
const slug = ref('')
const slugOverridden = ref(false)
const form = reactive<ContentFields>({ title: '', summary: '', body: '' })
const rich = ref<ArticleDocument | null>(creating && !academicScope ? articleFromPlainText('') : null)
const richLoaded = ref<string>()
const preview = ref<Item>()
const articleDialog = useTemplateRef<HTMLDialogElement>('articleDialog')
const previewOpen = ref(false)
const previewAssetIds = ref<Record<string, number>>({})
const previewMediaStatus = ref('')
let previewRequest = 0
const coverPickerOpen = ref(false)
const articlePreviewButton = useTemplateRef<HTMLButtonElement>('articlePreviewButton')
const cover = computed(() => rich.value?.version === 2 ? rich.value.cover : undefined)
const seo = computed(() => rich.value?.version === 2 ? rich.value.seo : undefined)
const articleText = computed(() => rich.value ? articlePlainText(rich.value) : form.body)
const article = computed(() => rich.value ? parseArticleDocument(rich.value) : undefined)
const articleParagraphs = computed(() => articlePreviewParagraphs(articleText.value))
const wordCount = computed(() => articleWordCount(articleText.value))
const exceedsParagraphLimits = computed(() => articleParagraphs.value.length > 30
  || articleParagraphs.value.some(paragraph => [...paragraph].length > 3000))
const revisions = ref<Revision[]>()
const working = ref(false)
const loading = ref(!creating)
const error = ref('')
const conflict = ref(false)
const notice = ref('')
useAdminFeedback(error, notice)
const { show: showToast, toast } = useAdminToast()
const initialDocument = JSON.stringify(rich.value)
const initialKind = kind.value
const saving = ref(false)
const savedTarget = ref('')
const dirty = computed(() => creating
  ? kind.value !== initialKind || !!slug.value || Object.values(form).some(Boolean)
    || Object.values(evidence).some(Boolean) || JSON.stringify(rich.value) !== initialDocument
  : !!item.value && (
  item.value.title !== form.title || item.value.summary !== form.summary || item.value.body !== form.body
  || (activeKind.value === 'post' && (rich.value ? JSON.stringify(article.value?.document ?? rich.value) : undefined) !== richLoaded.value)
  || (!!academicKind.value && (
    (item.value.academicDetail ?? '') !== evidence.academicDetail
    || (item.value.evidenceSource ?? '') !== evidence.evidenceSource || (item.value.sourceUrl ?? '') !== evidence.sourceUrl
  ))
))
useVisualEditor(dirty, working, savedTarget)
const canPublishItem = computed(() => canPublish(identity.value?.role))
const includeCover = ref(false)
const verifiedPublic = ref<'checking' | 'current' | 'different' | 'unavailable'>('unavailable')
const publicLink = computed(() => item.value?.kind === 'post' && item.value.status === 'published'
  && (verifiedPublic.value === 'current' || verifiedPublic.value === 'different') ? postPath(item.value.slug) : undefined)
let publicCheck = 0

async function checkPublicArticle() {
  const id = ++publicCheck
  const record = item.value
  verifiedPublic.value = 'unavailable'
  if (!record || record.kind !== 'post' || record.status !== 'published' || !postPath(record.slug)) return
  verifiedPublic.value = 'checking'
  try {
    const result = await $fetch<PostResult>(`/api/v1/public/news/${record.slug}`, { cache: 'no-store', retry: 0 })
    if (id !== publicCheck) return
    verifiedPublic.value = result.state === 'ready' && result.record.slug === record.slug
      && (!record.publicVersionPublishedAt || result.record.publishedAt === record.publicVersionPublishedAt)
      ? articleMatchesPublished(record, result.record) ? 'current' : 'different'
      : 'unavailable'
  } catch {
    if (id === publicCheck) verifiedPublic.value = 'unavailable'
  }
}

watch(item, () => {
  includeCover.value = false
  void checkPublicArticle()
})
onBeforeUnmount(() => { ++publicCheck })
const workflowNotices: Record<string, string> = {
  publish: 'Đã xuất bản.',
  unpublish: 'Đã gỡ xuất bản.',
  submit_review: 'Đã gửi duyệt minh chứng.',
  approve_review: 'Đã duyệt minh chứng.',
  return_review: 'Đã trả về bản nháp.',
}

useSeoMeta({ title: creating ? 'Tạo bản nháp' : 'Sửa nội dung' })

watch(() => form.title, (title) => {
  if (creating && kind.value === 'post' && !slugOverridden.value) slug.value = articleSlug(title)
})

function changeKind() {
  if (kind.value === 'post') rich.value = articleFromPlainText(form.body)
  else if (rich.value) {
    form.body = articleText.value
    rich.value = null
  }
  resetSlug()
}

function resetSlug() {
  slugOverridden.value = false
  slug.value = kind.value === 'post' ? articleSlug(form.title) : ''
}

function enableRich() {
  const converted = parseArticleDocument(articleFromPlainText(form.body))
  if (!converted || converted.body !== form.body) {
    error.value = 'Văn bản vượt giới hạn của trình soạn thảo. Hãy giữ bản văn bản hoặc chỉnh nội dung trước khi chuyển.'
    return
  }
  error.value = ''
  rich.value = converted.document
}

function setCover(image?: ArticleImage) {
  if (!rich.value) return
  const document: ArticleDocument = { ...rich.value, version: 2 }
  if (image) document.cover = image
  else delete document.cover
  rich.value = document
  coverPickerOpen.value = false
  includeCover.value = false
}

function setSeo(field: keyof ArticleSeo, event: Event) {
  if (!rich.value) return
  const value = (event.target as HTMLInputElement).value
  rich.value = { ...rich.value, version: 2, seo: { title: '', description: '', ...seo.value, [field]: value } }
}

async function openArticlePreview() {
  if (!articleDialog.value) return
  previewOpen.value = true
  articleDialog.value.showModal()
  const doc = article.value?.document
  if (doc?.version !== 2 || (!doc.cover && !doc.doc.content?.some(node => node.type === 'articleImage'))) return

  const started = ++previewRequest
  previewMediaStatus.value = 'Đang tải thông tin ảnh…'
  try {
    const { assets } = await request<{ assets: MediaAsset[] }>('media')
    if (started !== previewRequest) return
    previewAssetIds.value = Object.fromEntries(assets
      .filter(asset => asset.mediaType === 'image/png' && mediaPath(asset.key))
      .map(asset => [asset.key, asset.id]))
    previewMediaStatus.value = ''
  } catch (cause) {
    if (started === previewRequest) previewMediaStatus.value = adminError(cause)
  }
}

function clearArticlePreview() {
  ++previewRequest
  previewOpen.value = false
  previewAssetIds.value = {}
  previewMediaStatus.value = ''
}

function closeArticlePreview() {
  // A queued close event must not clear a dialog that has since reopened.
  if (articleDialog.value?.open) return
  clearArticlePreview()
  articlePreviewButton.value?.focus()
}

function setItem(value: Item) {
  item.value = value
  form.title = value.title
  form.summary = value.summary
  form.body = value.body
  rich.value = parseArticleDocument(value.articleDocument)?.document ?? null
  coverPickerOpen.value = false
  richLoaded.value = rich.value ? JSON.stringify(rich.value) : undefined
  conflict.value = false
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
    const response = cause as { data?: { error?: string } }
    conflict.value = response.data?.error === 'version_conflict'
    error.value = conflict.value
      ? 'Bản nháp đã thay đổi trong phiên khác. Nội dung đang sửa vẫn còn trong biểu mẫu.'
      : adminError(cause)
  } finally {
    working.value = false
    saving.value = false
    savedTarget.value = ''
  }
}

function load() {
  return run(async () => {
    try {
      setItem((await request<{ item: Item }>(endpoint)).item)
      if (!toast.value) showToast('Đã mở nội dung.')
    } finally {
      loading.value = false
    }
  })
}

function save() {
  if (rich.value && !article.value) {
    error.value = 'Nội dung vượt giới hạn hoặc có định dạng chưa được hỗ trợ.'
    return
  }
  return run(async () => {
    saving.value = true
    let fields: Record<string, unknown> = { ...form }
    if (article.value) {
      fields = { title: form.title, summary: form.summary, article_document: article.value.document }
    } else if (academicKind.value) {
      Object.assign(fields, {
        academic_detail: evidence.academicDetail, evidence_source: evidence.evidenceSource, source_url: evidence.sourceUrl,
      })
    }
    if (creating) {
      const data = await request<{ item: Item }>('content', 'POST', { item: { ...fields, kind: kind.value, slug: slug.value } })
      showToast('Đã tạo bản nháp.')
      savedTarget.value = `/admin/content/${data.item.id}`
      await navigateTo({ path: savedTarget.value, query: listLocation.value.query }, { replace: true })
    } else if (item.value) {
      const data = await request<{ item: Item }>(endpoint, 'PATCH', { item: fields, version: item.value.version })
      setItem(data.item)
      notice.value = 'Đã lưu bản nháp.'
    }
  })
}

function workflow(action: string, confirmation: string) {
  if (!item.value) return
  const coverKey = action === 'publish' && canPublishItem.value && item.value.publishCoverWithPost
    && includeCover.value ? cover.value?.key : undefined
  if (!confirm(coverKey ? 'Xuất bản bài viết và công khai ảnh bìa được chọn?' : confirmation)) return
  return run(async () => {
    const data = await request<{ item: Item }>(`${endpoint}/${action}`, 'POST', {
      version: item.value?.version, ...(coverKey ? { publish_cover_key: coverKey } : {}),
    })
    setItem(data.item)
    notice.value = workflowNotices[action] ?? 'Đã khôi phục vào bản nháp.'
  })
}

function archive() {
  if (!item.value || !confirm('Xóa bản nháp khỏi danh sách?')) return
  return run(async () => {
    await request(endpoint, 'DELETE', { version: item.value?.version })
    showToast('Đã xóa bản nháp khỏi danh sách.')
    savedTarget.value = listLocation.value.path
    await navigateTo(listLocation.value, { replace: true })
  })
}

function showPreview() {
  return run(async () => {
    preview.value = (await request<{ item: Item }>(`${endpoint}/preview`)).item
    notice.value = 'Đã tải bản xem trước.'
  })
}

function showRevisions() {
  return run(async () => {
    revisions.value = (await request<{ revisions: Revision[] }>(`${endpoint}/revisions`)).revisions
    notice.value = 'Đã tải lịch sử phiên bản.'
  })
}

function reloadConflictedDraft() {
  if (confirm('Tải bản nháp mới nhất và bỏ các thay đổi trong biểu mẫu?')) void load()
}

watch(generation, () => {
  articleDialog.value?.close()
  clearArticlePreview()
  coverPickerOpen.value = false
  item.value = undefined
  preview.value = undefined
  revisions.value = undefined
  rich.value = null
  richLoaded.value = undefined
  Object.assign(form, { title: '', summary: '', body: '' })
  Object.assign(evidence, { academicDetail: '', evidenceSource: '', sourceUrl: '' })
  resetSlug()
  error.value = ''
  notice.value = ''
  conflict.value = false
  if (!identity.value) void navigateTo('/admin/login', { replace: true })
  else if (creating && kind.value === 'post') rich.value = articleFromPlainText('')
})


onMounted(() => { if (!creating) void load() })
</script>

<template>
  <section class="space-y-5">
    <NuxtLink :to="listLocation" class="site-text-link">Quay lại nội dung</NuxtLink>
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="admin-heading">{{ creating ? 'Tạo bản nháp' : 'Sửa nội dung' }}</h1>
      <span v-if="item || creating" class="admin-chip" aria-live="polite" :class="{ 'is-saved': !creating && !dirty && !saving }">
        {{ saving ? 'Đang lưu…' : dirty || creating ? 'Chưa lưu' : 'Đã lưu' }}
      </span>
    </div>
    <NuxtLink v-if="!academicKind" :to="activeKind === 'page' ? '/admin/guide/quan-ly-trang' : '/admin/guide/dang-bai'" class="site-text-link">Hướng dẫn biên tập</NuxtLink>
    <p v-if="error">{{ error }}</p>
    <button v-if="conflict" class="admin-button" type="button" :disabled="working" @click="reloadConflictedDraft">Tải bản mới nhất</button>
    <p v-if="notice">{{ notice }}</p>
    <p v-if="loading" role="status">Đang tải…</p>
    <button v-else-if="!creating && !item" class="admin-button" type="button" @click="load">Tải lại</button>

    <div v-if="identity && (creating || item)" class="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <form class="admin-panel min-w-0" @submit.prevent="save">
        <fieldset class="admin-form" :disabled="working">
          <template v-if="creating">
            <label>Loại nội dung
              <select v-model="kind" @change="changeKind">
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
              <input v-model.trim="slug" required maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" autocapitalize="none" @input="slugOverridden = true">
            </label>
            <button v-if="kind === 'post' && slugOverridden" type="button" class="site-text-link justify-self-start" @click="resetSlug">Dùng slug từ tiêu đề</button>
          </template>
          <p v-if="item">{{ kindLabels[item.kind] }} · {{ item.slug }}</p>
          <label>Tiêu đề <input v-model="form.title" required maxlength="180"></label>
          <label>Tóm tắt <textarea v-model="form.summary" rows="3" maxlength="700" /></label>
          <template v-if="activeKind === 'post' && rich">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-semibold">Nội dung bài viết</h2>
              <span class="text-sm">{{ wordCount }} từ</span>
            </div>
            <ArticleRichEditor v-model="rich" :disabled="working" />
            <div class="grid gap-2">
              <p v-if="cover">Ảnh bìa hiện tại · {{ cover.alt }}</p>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="admin-button" :aria-expanded="coverPickerOpen"
                  @click="coverPickerOpen = !coverPickerOpen">{{ cover ? 'Đổi hoặc sửa ảnh bìa' : 'Chọn ảnh bìa' }}</button>
                <button v-if="cover" type="button" class="admin-button" @click="setCover()">Gỡ ảnh bìa</button>
              </div>
              <ArticleMediaPicker v-if="coverPickerOpen" :initial="cover" :disabled="working"
                allow-upload action="Áp dụng ảnh bìa" @select="setCover" @cancel="coverPickerOpen = false" />
            </div>
            <label>Tiêu đề SEO
              <input :value="seo?.title ?? ''" :maxlength="articleSeoTitleLimit" @input="setSeo('title', $event)">
            </label>
            <label>Mô tả SEO
              <input :value="seo?.description ?? ''" :maxlength="articleSeoDescriptionLimit" @input="setSeo('description', $event)">
            </label>
            <p class="text-sm">Để trống để dùng tiêu đề và tóm tắt của bài viết.</p>
            <p v-if="!article" class="text-sm" role="status">Nội dung vượt giới hạn hoặc có định dạng chưa được hỗ trợ.</p>
          </template>
          <template v-else>
            <label>Nội dung văn bản <textarea v-model="form.body" rows="12" :maxlength="academicKind ? 3000 : 24000" /></label>
            <p class="text-sm">Dùng một dòng trống giữa các đoạn. Tối đa 30 đoạn, mỗi đoạn 3.000 ký tự.</p>
            <button v-if="activeKind === 'post'" type="button" class="admin-button justify-self-start" @click="enableRich">Bật định dạng bài viết</button>
          </template>
          <template v-if="academicKind">
            <label>{{ detailLabels[academicKind] }} <input v-model="evidence.academicDetail" maxlength="180"></label>
            <label>Tên nguồn minh chứng <input v-model="evidence.evidenceSource" maxlength="180"></label>
            <label>URL minh chứng (HTTPS)
              <input v-model.trim="evidence.sourceUrl" type="url" inputmode="url" maxlength="2048" autocapitalize="none">
            </label>
            <p class="text-sm">Có thể lưu nháp khi thiếu minh chứng. Cần tóm tắt, nội dung và nguồn có URL HTTPS trước khi gửi duyệt.</p>
          </template>
          <div class="flex flex-wrap gap-2">
            <button class="admin-button" type="submit" :disabled="working || (!!rich && !article)">Lưu bản nháp</button>
            <button v-if="activeKind === 'post'" ref="articlePreviewButton" type="button" class="admin-button"
              aria-haspopup="dialog" @click="openArticlePreview">Xem trước</button>
          </div>
        </fieldset>
      </form>

      <div v-if="item" class="admin-panel">
        <h2 class="text-xl font-semibold">Quy trình</h2>
        <div v-if="activeKind === 'post'" class="space-y-2">
          <p aria-live="polite">
            {{ item.status === 'draft' ? 'Bản nháp đã lưu, chưa công khai.'
              : verifiedPublic === 'current' ? 'Đã xuất bản. Bản lưu trùng với nội dung công khai.'
                : verifiedPublic === 'different' ? 'Đã lưu bản nháp. Bản công khai có thể khác bản lưu.'
                  : verifiedPublic === 'checking' ? 'Đang kiểm tra bản công khai…'
                    : 'CMS ghi nhận đã xuất bản, nhưng chưa xác minh được trang công khai.' }}
          </p>
          <a v-if="publicLink" :href="publicLink" target="_blank" rel="noopener noreferrer" class="site-text-link">Mở bài công khai</a>
          <button v-else-if="item.status === 'published' && verifiedPublic === 'unavailable'" class="site-text-link" type="button"
            @click="checkPublicArticle">Kiểm tra lại</button>
        </div>
        <p v-else>{{ item.status === 'published' ? 'Có bản công khai. Bản công khai chỉ đổi khi xuất bản lại.' : 'Bản nháp chưa công khai.' }}</p>
        <p v-if="item.reviewState">{{ reviewLabels[item.reviewState] }}</p>
        <p v-if="item.reviewedAt && item.reviewerId" class="text-sm">
          Duyệt lúc {{ item.reviewedAt }} · ID người duyệt {{ item.reviewerId }}
        </p>
        <p v-if="dirty">Lưu phần đang sửa trước khi dùng các thao tác dưới đây.</p>
        <label v-if="canPublishItem && item.publishCoverWithPost && cover" class="flex items-start gap-2">
          <input v-model="includeCover" type="checkbox" :disabled="working || dirty">
          Công khai ảnh bìa cùng bài viết khi chọn Xuất bản
        </label>
        <p v-else-if="canPublishItem && cover && !item.publishCoverWithPost" class="text-sm">Máy chủ hiện tại yêu cầu ảnh bìa đã được xuất bản riêng trước khi công khai bài.</p>
        <div class="flex flex-wrap gap-2">
          <button v-if="activeKind !== 'post'" type="button" class="admin-button" :disabled="working || dirty" @click="showPreview">Xem trước</button>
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
        <NuxtLink v-if="!academicKind" :to="activeKind === 'page' ? '/admin/guide/quan-ly-trang' : '/admin/guide/dang-bai'" class="site-text-link">Hướng dẫn duyệt và xuất bản</NuxtLink>
      </div>
    </div>

    <dialog v-if="identity && activeKind === 'post' && (creating || item)" ref="articleDialog" class="article-preview-dialog admin-panel"
      aria-labelledby="article-preview-heading" @close="closeArticlePreview">
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="article-preview-heading" class="text-xl font-semibold">Xem trước bản nháp riêng tư</h2>
        <button type="button" class="admin-button" autofocus @click="articleDialog?.close()">Đóng xem trước</button>
      </header>
      <p class="text-sm">Đang xem nội dung trong biểu mẫu. Thao tác xem trước không lưu hoặc xuất bản.</p>
      <p v-if="exceedsParagraphLimits" class="text-sm">Nội dung vượt giới hạn 30 đoạn hoặc 3.000 ký tự mỗi đoạn.</p>
      <p v-else-if="rich && !article" class="text-sm">Xem trước dưới dạng văn bản vì định dạng hoặc kích thước vượt giới hạn.</p>
      <p v-if="previewMediaStatus" role="status">{{ previewMediaStatus }}</p>
      <PublicArticleView v-if="previewOpen" preview :title="form.title" :summary="form.summary" :paragraphs="articleParagraphs"
        :article-document="article?.document" :asset-ids="previewAssetIds" />
    </dialog>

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
            <ArticleDocumentBody v-if="revision.snapshot.article_document" preview
              :document="revision.snapshot.article_document" :paragraphs="articlePreviewParagraphs(revision.snapshot.body)" />
            <p v-else class="whitespace-pre-wrap">{{ revision.snapshot.body }}</p>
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

<style scoped>
.article-preview-dialog {
  width: min(1080px, calc(100% - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  overflow: auto;
  overscroll-behavior: contain;
  container-type: inline-size;
  color: var(--pe-ink);
}
.article-preview-dialog::backdrop { background: rgb(7 21 33 / 65%); }
</style>
