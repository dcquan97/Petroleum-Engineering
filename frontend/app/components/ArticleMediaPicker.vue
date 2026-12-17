<script setup lang="ts">
import { mediaLimit, mediaPath, mediaUploadType } from '#shared/website'
import type { MediaAsset } from '#shared/website'
import { articleAltLimit, articleCaptionLimit, parseArticleImage } from '~~/lib/article-document'
import type { ArticleImage } from '~~/lib/article-document'

const props = defineProps<{ initial?: ArticleImage, action: string, disabled: boolean, allowUpload?: boolean }>()
const emit = defineEmits<{ select: [image: ArticleImage], cancel: [] }>()
const { generation, request } = useAdminApi()
const assets = ref<MediaAsset[]>([])
const key = ref(props.initial?.key ?? '')
const alt = ref(props.initial?.alt ?? '')
const caption = ref(props.initial?.caption ?? '')
const loading = ref(true)
const error = ref('')
const uploadError = ref('')
const uploading = ref(false)
const uploadFile = ref<File>()
const uploadLabel = ref('')
const uploadPicker = useTemplateRef<HTMLInputElement>('uploadPicker')

function chooseFile(event: Event) {
  uploadFile.value = (event.target as HTMLInputElement).files?.[0]
  uploadError.value = ''
}

async function upload() {
  const file = uploadFile.value
  const label = uploadLabel.value.trim()
  const type = file && mediaUploadType(file.type, file.name)
  if (!props.allowUpload || props.disabled || uploading.value) return
  if (!file || !label || !type || type === 'application/pdf' || file.size < 1 || file.size > mediaLimit) {
    uploadError.value = 'Chọn ảnh PNG, JPEG hoặc WebP tối đa 2 MiB và nhập nhãn ảnh.'
    return
  }
  const current = generation.value
  uploading.value = true
  uploadError.value = ''
  try {
    const { asset } = await request<{ asset: MediaAsset }>('media', 'POST', file, { label, type })
    if (!active || current !== generation.value) return
    if (asset.published || asset.mediaType !== 'image/png' || !mediaPath(asset.key)) throw new Error('Invalid private cover')
    assets.value = [asset, ...assets.value.filter(other => other.id !== asset.id)]
    key.value = asset.key
    uploadFile.value = undefined
    uploadLabel.value = ''
    if (uploadPicker.value) uploadPicker.value.value = ''
  } catch (cause) {
    if (active && current === generation.value) uploadError.value = adminError(cause)
  } finally {
    if (active && current === generation.value) uploading.value = false
  }
}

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
  if (!props.disabled && !uploading.value && image.value && option.value) emit('select', image.value)
}

onMounted(load)
</script>

<template>
  <fieldset class="grid gap-2 rounded border border-petroleum-line p-3" :disabled="disabled || uploading" @keydown.esc.stop.prevent="emit('cancel')">
    <legend>Thư viện ảnh</legend>
    <div v-if="allowUpload" class="grid gap-2">
      <label>Nhãn ảnh tải lên <input v-model.trim="uploadLabel" maxlength="100" @keydown.enter.prevent></label>
      <label>Tệp ảnh bìa mới <input ref="uploadPicker" type="file" accept="image/png,image/jpeg,image/webp" @change="chooseFile"></label>
      <button type="button" class="admin-button justify-self-start" :disabled="loading" @click="upload">{{ uploading ? 'Đang tải…' : 'Tải lên ảnh riêng tư' }}</button>
      <p v-if="uploadError" role="alert">{{ uploadError }}</p>
    </div>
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
        :image="{ key: option.key, alt: alt.trim() || option.label, caption: caption.trim() }" />
      <p v-if="option && !option.published" class="text-sm">Ảnh đang riêng tư và có thể lưu vào bản nháp.</p>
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
