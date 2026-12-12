<script setup lang="ts">
import type { HomeSettings } from '#shared/visual-page'
import { competencies } from '~/utils/parity-copy'

defineProps<{ cards?: HomeSettings['cards'] }>()
</script>

<template>
  <ul class="competency-grid">
    <li v-for="(item, index) in competencies" :key="item.title" class="competency-card" :style="{ '--competency-colour': item.colour }">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path :d="item.path" />
        <circle v-if="'circle' in item" :cx="item.circle[0]" :cy="item.circle[1]" :r="item.circle[2]" />
      </svg>
      <h3>{{ cards?.[index]?.title ?? item.title }}</h3>
      <p>{{ cards?.[index]?.description ?? item.description }}</p>
    </li>
  </ul>
</template>
