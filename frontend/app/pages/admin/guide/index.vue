<script setup lang="ts">
import { guidePath, legacyGuidePath } from '#shared/guide'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const router = useRouter()
// Hashes never reach SSR. Wait until hydration so old bookmarked #xuat-ban
// opens the article guide instead of losing its fragment in a server redirect.
onMounted(() => { void router.replace(legacyGuidePath(router.currentRoute.value.hash) ?? guidePath('quan-ly-trang')) })
</script>
<template>
  <p><NuxtLink class="site-text-link" to="/admin/guide/quan-ly-trang">Mở hướng dẫn chỉnh sửa trang</NuxtLink></p>
</template>
