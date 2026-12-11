<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
await navigateTo('/admin/content', { replace: true })
</script>

<template>
  <NuxtLink to="/admin/content">Nội dung</NuxtLink>
</template>
