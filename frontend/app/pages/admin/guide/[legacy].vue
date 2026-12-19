<script setup lang="ts">
import { legacyGuideRoute } from '#shared/guide'

definePageMeta({ layout: 'admin', middleware: 'admin-auth', validate: route => Boolean(legacyGuideRoute(route.params.legacy)), key: route => route.path })
const target = legacyGuideRoute(useRoute().params.legacy)
if (!target) throw createError({ statusCode: 404, statusMessage: 'Guide not found' })
await navigateTo(target, { replace: true })
</script>

<template><span /></template>
