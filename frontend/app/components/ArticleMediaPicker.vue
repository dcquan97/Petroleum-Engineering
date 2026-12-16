<script setup lang="ts">
import { mediaPath } from '#shared/website'
import type { MediaAsset } from '#shared/website'
import { articleAltLimit, articleCaptionLimit, parseArticleImage } from '~~/lib/article-document'
import type { ArticleImage } from '~~/lib/article-document'

const props = defineProps<{ initial?: ArticleImage, action: string, disabled: boolean }>()
const emit = defineEmits<{ select: [image: ArticleImage], cancel: [] }>()
const { generation, request } = useAdminApi()
const assets = ref<MediaAsset[]>([])
const key = ref(props.initial?.key ?? '')
const alt = ref(props.initial?.alt ?? '')
const caption = ref(props.initial?.caption ?? '')
const loading = ref(true)
const error = ref('')
const option = computed(() => assets.value.find(asset => asset.key === key.value))
const image = computed(() => parseArticleImage({ key: key.value, alt: alt.value.trim(), caption: caption.value.trim() }))
let active = true
onBeforeUnmount(() => { active = false })
watch(generation, () => emit('cancel'), { flush: 'sync' })

async function load() {
  const current = generation.value
  loading.value = true
  error.value = ''
  try {
    const { assets: records } = await request<{ assets: MediaAsset[] }>('media')
    if (active && current === generation.value) {
      assets.value = records.filter(asset => asset.mediaType === 'image/png' && mediaPath(asset.key))
      if (!option.value) key.value = ''
    }
  } catch (cause) {
    if (active && current === generation.value) error.value = adminError(cause)
  } finally {
    if (active && current === generation.value) loading.value = false
  }
}

function select() {
  if (!props.disabled && image.value && option.value) emit('select', image.value)
}

onMounted(load)
</script>

<template>
  <fieldset class="grid gap-2 rounded border border-petroleum-line p-3" :disabled="disabled" @keydown.esc.stop.prevent="emit('cancel')">
    <legend>Thư viện ảnh</legend>
    <p v-if="loading" role="status">Đang tải thư viện…</p>
    <template v-else-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" class="admin-button justify-self-start" @click="load">Tải lại thư viện</button>
    </template>
    <p v-else-if="!assets.length">Thư viện chưa có ảnh PNG.</p>
    <template v-else>
      <label>Ảnh PNG
        <select v-model="key">
          <option value="" disabled>Chọn ảnh</option>
          <option v-for="asset in assets" :key="asset.key" :value="asset.key">
            {{ asset.label }} · {{ asset.published ? 'Công khai' : 'Chưa công khai' }}
          </option>
        </select>
      </label>
      <ArticleMediaFigure v-if="option" :key="option.id" preview :asset-id="option.id"
        :image="{ key: option.key, alt: alt.trim() || option.label, caption: '' }" />
      <p v-if="option && !option.published" class="text-sm">Hãy xuất bản ảnh trong thư viện trước khi xuất bản bài viết.</p>
      <label>Văn bản thay thế <input v-model="alt" :maxlength="articleAltLimit" @keydown.enter.prevent></label>
      <label>Chú thích ảnh <input v-model="caption" :maxlength="articleCaptionLimit" @keydown.enter.prevent></label>
      <p v-if="option && !image" class="text-sm">Nhập văn bản thay thế và dùng văn bản thuần cho mô tả ảnh.</p>
    </template>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="admin-button" :disabled="!image || !option || loading || !!error" @click="select">{{ action }}</button>
      <button type="button" class="admin-button" @click="emit('cancel')">Đóng thư viện</button>
    </div>
  </fieldset>
</template>
