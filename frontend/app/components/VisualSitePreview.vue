<script setup lang="ts">
import type { ListResult } from '#shared/public-content'
import { publicPaths } from '~~/lib/site-routes'
import type { PublicPage } from '~~/lib/site-routes'
import type { PageText } from '#shared/visual-page'
import type { MediaAsset, WebsiteDraft } from '#shared/website'

const props = defineProps<{
  section: PublicPage
  page: PageText | null
  website: WebsiteDraft | null
  listing?: ListResult
  media: MediaAsset[]
}>()

const { identity, generation, getPng } = useAdminApi()
const viewport = ref<'mobile' | 'tablet' | 'desktop'>('mobile')
const widths = { mobile: 390, tablet: 768, desktop: 1200 } as const
const assets = ref<Record<string, string>>({})
const imageError = ref(false)
const selected = computed(() => [...new Set([
  props.website?.logo_key, props.section === 'home' ? props.website?.banner_key : undefined,
  props.page?.visualLayout?.home?.heroImage,
].filter(Boolean))])

watch(() => [selected.value.join(','), props.media, generation.value] as const, async ([, library], _, onCleanup) => {
  const stops = new AbortController()
  const urls = new Map<string, string>()
  assets.value = {}
  imageError.value = false
  onCleanup(() => {
    stops.abort()
    for (const url of urls.values()) URL.revokeObjectURL(url)
  })
  if (!identity.value) return

  await Promise.all(selected.value.map(async (key) => {
    if (!key) return
    const asset = library.find(item => item.key === key && item.mediaType === 'image/png')
    if (!asset) {
      imageError.value = true
      return
    }
    try {
      const blob = await getPng(asset.id, stops.signal)
      if (stops.signal.aborted) return
      if (!blob) {
        imageError.value = true
        return
      }
      urls.set(key, URL.createObjectURL(blob))
      assets.value = Object.fromEntries(urls)
    } catch {
      if (!stops.signal.aborted) imageError.value = true
    }
  }))
}, { immediate: true })
</script>

<template>
  <section v-if="identity" class="visual-preview space-y-3" aria-label="Xem trước website">
    <div class="visual-preview-tools flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-xl font-semibold">Xem trước website</h2>
      <label>Kích thước
        <select v-model="viewport" class="admin-button">
          <option value="mobile">Điện thoại · 390 px</option>
          <option value="tablet">Máy tính bảng · 768 px</option>
          <option value="desktop">Máy tính · 1200 px</option>
        </select>
      </label>
    </div>
    <p v-if="imageError" role="status">Một số ảnh xem trước chưa tải được qua thư viện của site.</p>
    <div class="visual-preview-scroll" :data-width="viewport" tabindex="0" role="region" aria-label="Khung xem trước">
      <div class="visual-preview-width" :style="{ width: widths[viewport] + 'px' }" lang="en">
        <PublicChrome :website="website" :active-path="publicPaths[section]" :assets="assets" preview>
          <PublicPageView :section="section" :page="page" :website="website" :listing="listing" :assets="assets" preview />
        </PublicChrome>
      </div>
    </div>
  </section>
</template>
