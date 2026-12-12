<script setup lang="ts">
import { isPublicPage } from '~~/lib/site-routes'
import { navigationLabels } from '~/utils/parity-copy'

definePageMeta({ layout: 'admin', middleware: 'admin-auth', key: route => route.path })
const slug = useRoute().params.slug
if (!isPublicPage(slug)) throw createError({ statusCode: 404 })
useSeoMeta({ title: `Sửa trang ${navigationLabels[slug]}` })
</script>

<template>
  <ClientOnly>
    <VisualPageEditor :slug="slug" />
    <template #fallback><p role="status">Đang mở trình sửa trang…</p></template>
  </ClientOnly>
</template>
