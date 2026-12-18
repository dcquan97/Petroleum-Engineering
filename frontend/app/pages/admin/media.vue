<script setup lang="ts">
import { canPublish } from '#shared/admin'
import { mediaLimit, mediaPath, mediaUploadType, uploadMediaTypes } from '#shared/website'
import type { MediaAsset } from '#shared/website'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
useSeoMeta({ title: 'Thư viện tệp' })
const { identity, request, peek } = useAdminApi()
const assets = ref<MediaAsset[]>([])
const file = ref<File>()
const picker = useTemplateRef<HTMLInputElement>('picker')
const label = ref('')
const error = ref('')
const notice = ref('')
useAdminFeedback(error, notice)
const busy = ref(false)
const loading = ref(true)
const publisher = computed(() => canPublish(identity.value?.role))

async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    busy.value = false
    loading.value = false
  }
}

function load(manual = false) {
  const previous = peek<{ assets: MediaAsset[] }>('media')
  if (previous) {
    assets.value = previous.assets
    loading.value = false
  }
  return run(async () => {
    try {
      assets.value = (await request<{ assets: MediaAsset[] }>('media')).assets
      if (manual) notice.value = 'Đã tải lại thư viện.'
    } catch (cause) {
      assets.value = []
      throw cause
    }
  })
}

function pick(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0]
}

function upload() {
  const selected = file.value
  const title = label.value.trim()
  const type = selected && mediaUploadType(selected.type, selected.name)
  if (!selected || !title || !type || selected.size > mediaLimit || selected.size < 1) {
    error.value = 'Chọn tệp PNG, JPEG, WebP hoặc PDF không rỗng, tối đa 2 MiB, và nhập nhãn.'
    return
  }
  return run(async () => {
    const { asset } = await request<{ asset: MediaAsset }>('media', 'POST', selected, { label: title, type })
    assets.value = [asset, ...assets.value]
    file.value = undefined
    label.value = ''
    if (picker.value) picker.value.value = ''
    notice.value = 'Đã tải lên ở chế độ riêng tư.'
  })
}

function visibility(asset: MediaAsset) {
  if (!confirm(asset.published ? 'Gỡ ảnh khỏi website công khai?' : 'Xác nhận ảnh được phép công khai?')) return
  return run(async () => {
    const action = asset.published ? 'unpublish' : 'publish'
    const response = await request<{ asset: MediaAsset }>(`media/${asset.id}/${action}`, 'POST', {})
    assets.value = assets.value.map(existing => existing.id === asset.id ? response.asset : existing)
    notice.value = response.asset.published ? 'Đã xuất bản ảnh.' : 'Đã gỡ ảnh công khai.'
  })
}

onMounted(() => load())
</script>

<template>
  <section class="space-y-5">
    <h1 class="admin-heading">Thư viện tệp</h1>
    <NuxtLink to="/admin/guide#thu-vien" class="site-text-link inline-flex min-h-11 items-center">Hướng dẫn thư viện và quyền công khai</NuxtLink>
    <p v-if="error">{{ error }}</p>
    <p v-if="notice">{{ notice }}</p>
    <form class="admin-panel admin-form max-w-3xl" @submit.prevent="upload">
      <h2 class="text-xl font-semibold">Tải tệp riêng tư</h2>
      <label>Nhãn tệp <input v-model.trim="label" maxlength="100" required></label>
      <label>Chọn tệp PNG, JPEG, WebP hoặc PDF <input ref="picker" type="file" :accept="uploadMediaTypes.join(',')" required @change="pick"></label>
      <p>Tối đa 2 MiB. JPEG/WebP tĩnh chuyển thành PNG, cạnh dài tối đa 800 px. PNG gốc chỉ nhận dạng không interlace. PDF chỉ tải xuống trong quản trị.</p>
      <button type="submit" class="admin-button" :disabled="busy">Tải lên</button>
    </form>
    <button type="button" class="admin-button" :disabled="busy" @click="load(true)">Tải lại thư viện</button>
    <AdminSkeleton v-if="loading" />
    <p v-else-if="!error && !assets.length">Chưa có tệp.</p>
    <ul class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="asset in assets" :key="asset.id" class="admin-panel">
        <h2 class="font-semibold">{{ asset.label }}</h2>
        <p>{{ asset.mediaType === 'image/png' ? 'PNG' : 'PDF' }} · {{ Math.ceil(asset.byteSize / 1024) }} KiB · {{ asset.published ? 'Công khai' : 'Riêng tư' }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <a :href="`/api/v1/admin/media/${asset.id}/file`" class="site-text-link inline-flex min-h-11 items-center">Tải xuống trong quản trị</a>
          <a v-if="asset.published && mediaPath(asset.key)" :href="mediaPath(asset.key)" class="site-text-link inline-flex min-h-11 items-center">Xem ảnh công khai</a>
          <button v-if="publisher && asset.mediaType === 'image/png'" type="button" class="admin-button" :disabled="busy" @click="visibility(asset)">
            {{ asset.published ? 'Gỡ ảnh công khai' : 'Xuất bản ảnh' }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
