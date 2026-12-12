<script setup lang="ts">
import { competencies } from '~/utils/parity-copy'
</script>

<template>
  <ul class="competency-grid">
    <li v-for="item in competencies" :key="item.title" class="competency-card" :style="{ '--competency-colour': item.colour }">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path :d="item.path" />
        <circle v-if="'circle' in item" :cx="item.circle[0]" :cy="item.circle[1]" :r="item.circle[2]" />
      </svg>
      <h3>{{ item.title }}</h3>
      <p>{{ item.description }}</p>
    </li>
  </ul>
</template>
