<script setup lang="ts">
const { toast, dismiss } = useAdminToast()
watch(toast, (message, _, onCleanup) => {
  if (!message || message.tone === 'error') return
  const timer = setTimeout(() => dismiss(message.id), 6500)
  onCleanup(() => clearTimeout(timer))
})
</script>

<template>
  <div class="admin-toast-layer">
    <div role="status" aria-atomic="true" class="sr-only"><span v-if="toast?.tone === 'success'" :key="toast.id">{{ toast.text }}</span></div>
    <div role="alert" aria-atomic="true" class="sr-only"><span v-if="toast?.tone === 'error'" :key="toast.id">{{ toast.text }}</span></div>
    <div v-if="toast" class="admin-toast-card" :data-tone="toast.tone" data-testid="admin-toast">
      <div aria-hidden="true"><strong>{{ toast.tone === 'error' ? 'Có lỗi' : 'Thành công' }}</strong><p>{{ toast.text }}</p></div>
      <button type="button" aria-label="Đóng thông báo" @click="dismiss(toast.id)">×</button>
    </div>
  </div>
</template>

<style scoped>
.admin-toast-layer { position: fixed; z-index: 60; inset: 1rem 1rem auto auto; width: min(25rem, calc(100% - 2rem)); pointer-events: none; }
.admin-toast-card { pointer-events: auto; display: flex; align-items: flex-start; gap: .75rem; justify-content: space-between; color: #142720; background: #effbf5; border: 1px solid #267457; border-inline-start-width: 5px; border-radius: .65rem; padding: .65rem .75rem; box-shadow: 0 6px 24px #15273425; overflow-wrap: anywhere; }
.admin-toast-card[data-tone="error"] { color: #55141d; background: #fff3f4; border-color: #a03345; }
.admin-toast-card button { color: inherit; min-width: 44px; min-height: 44px; font-size: 1.4rem; }
@media (max-width: 760px) { .admin-toast-layer { inset: .6rem .6rem auto .6rem; width: auto; } }
</style>
