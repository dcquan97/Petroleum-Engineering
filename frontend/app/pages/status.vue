<script setup lang="ts">
import { copy } from '~/utils/messages'

useSeoMeta({ title: copy.health, robots: 'noindex' })
const { data, status } = useApiHealth('ready')
</script>

<template>
  <div class="site-container site-body">
    <h1 class="text-3xl font-semibold">{{ copy.health }}</h1>
    <p class="mt-4" role="status">
      {{ status === 'pending' ? copy.healthPending : data?.status === 'ok' ? copy.healthReady : copy.healthUnavailable }}
    </p>
  </div>
</template>
