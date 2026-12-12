<script setup lang="ts">
defineProps<{ to: string, preview?: boolean, external?: boolean, current?: boolean }>()
</script>

<template>
  <span v-if="preview" role="link" aria-disabled="true" :aria-current="current ? 'page' : undefined"><slot /></span>
  <NuxtLink v-else :to="to" :external="external" :rel="external ? 'noreferrer' : undefined"
    :aria-current="current ? 'page' : undefined"><slot /></NuxtLink>
</template>
