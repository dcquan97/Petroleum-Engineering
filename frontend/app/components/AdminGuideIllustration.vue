<script setup lang="ts">
const props = defineProps<{ image: string; alt: string; caption: string }>()
const src = computed(() => '/admin-guide/' + props.image + '.webp')
</script>

<template>
  <figure class="my-5 space-y-2">
    <a :href="src" target="_blank" rel="noopener" class="site-text-link block">
      <img :src="src" :alt="alt" loading="lazy" decoding="async" class="max-h-[32rem] max-w-full rounded-lg border object-contain">
      <span class="sr-only">Mở ảnh minh họa ở thẻ mới</span>
    </a>
    <figcaption class="text-sm">{{ caption }}</figcaption>
  </figure>
</template>
