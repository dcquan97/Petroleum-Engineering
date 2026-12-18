<script setup lang="ts">
import { guideImages } from '#shared/guide-images'
const props = defineProps<{ image: keyof typeof guideImages; alt: string; caption: string }>()
const size = computed(() => guideImages[props.image])
const src = computed(() => '/admin-guide/' + props.image + '.webp')
const mobile = computed(() => '/admin-guide/' + props.image + '-mobile.webp')
</script>
<template>
  <figure class="guide-figure" :style="{ '--shot-width': size.width + 'px' }">
    <a :href="src" target="_blank" rel="noopener" class="guide-shot">
      <picture>
        <source media="(max-width: 480px)" :srcset="mobile" :width="size.mobileWidth" :height="size.mobileHeight">
        <img :src="src" :alt="alt" :width="size.width" :height="size.height" loading="eager" decoding="async">
      </picture>
      <span class="sr-only">Mở ảnh minh họa ở thẻ mới</span>
    </a>
    <figcaption>{{ caption }} <a :href="src" class="site-text-link" target="_blank" rel="noopener">Xem ảnh gốc<span class="sr-only"> (thẻ mới): {{ alt }}</span></a></figcaption>
  </figure>
</template>
<style scoped>
.guide-figure{width:100%;max-width:var(--shot-width);min-width:0;margin:.75rem 0 .3rem}
.guide-shot,.guide-shot picture,.guide-shot img{display:block;width:100%;max-width:100%}
.guide-shot{border-radius:.45rem;overflow:hidden;outline:1px solid var(--pe-line);outline-offset:0;background:#fff}
.guide-shot:focus-visible{outline:3px solid var(--pe-link);outline-offset:2px}
.guide-shot img{height:auto;margin:0}
figcaption{margin-top:.45rem;font-size:.89rem;line-height:1.5;color:var(--pe-muted)}
</style>
