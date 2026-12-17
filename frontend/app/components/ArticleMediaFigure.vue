<script setup lang="ts">
import { mediaPath, newsCoverPath } from '#shared/website'
import type { ArticleImage } from '~~/lib/article-document'

const props = defineProps<{ image: ArticleImage, preview?: boolean, assetId?: number, coverPostSlug?: string }>()
const blobUrl = ref<string>()
const failed = ref(false)
const src = computed(() => {
  if (props.preview) return blobUrl.value
  return props.coverPostSlug ? newsCoverPath(props.coverPostSlug, props.image.key) : mediaPath(props.image.key)
})

if (import.meta.client && props.preview) {
  const { getPng, generation } = useAdminApi()
  const session = generation.value
  watch([() => props.assetId, generation], async ([id, current], _, onCleanup) => {
    blobUrl.value = undefined
    failed.value = false
    if (!id || current !== session) return
    const controller = new AbortController()
    let url: string | undefined
    onCleanup(() => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    })
    try {
      const blob = await getPng(id, controller.signal)
      if (!blob || controller.signal.aborted || current !== generation.value) return
      url = URL.createObjectURL(blob)
      blobUrl.value = url
    } catch {
      if (!controller.signal.aborted) failed.value = true
    }
  }, { immediate: true, flush: 'sync' })
}
</script>

<template>
  <figure class="my-4 space-y-2">
    <img v-if="src" :src="src" :alt="image.alt" class="h-auto max-w-full rounded" decoding="async">
    <p v-else-if="preview" class="text-sm">
      {{ failed || !assetId ? 'Ảnh chưa tải được' : 'Đang tải ảnh…' }} · {{ image.alt }}
    </p>
    <figcaption v-if="image.caption" class="text-sm">{{ image.caption }}</figcaption>
  </figure>
</template>
