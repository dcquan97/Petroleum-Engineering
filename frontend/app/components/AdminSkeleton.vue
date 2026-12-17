<template>
  <div role="status" class="admin-panel">
    <span class="sr-only">Đang tải…</span>
    <div v-for="n in 3" :key="n" aria-hidden="true" class="grid gap-3 py-3 motion-safe:animate-pulse">
      <div class="h-4 w-3/5 rounded bg-current opacity-15" />
      <div class="h-3 w-2/5 rounded bg-current opacity-10" />
    </div>
  </div>
</template>
