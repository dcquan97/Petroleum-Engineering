import type { ComputedRef, Ref } from 'vue'

export const visualEditorLogoutEvent = 'pe-visual-editor-before-logout'

export function useVisualEditor(dirty: ComputedRef<boolean>, busy: ComputedRef<boolean> | Ref<boolean>) {
  const { generation, identity } = useAdminApi()
  const started = generation.value
  const mounted = ref(false)
  const active = computed(() => mounted.value && !!identity.value && generation.value === started)
  const blocked = () => busy.value || dirty.value

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!active.value || !blocked()) return
    event.preventDefault()
    event.returnValue = ''
  }

  function beforeLogout(event: Event) {
    if (active.value && dirty.value && !window.confirm('Đăng xuất và bỏ những thay đổi chưa lưu?')) event.preventDefault()
  }

  onMounted(() => {
    mounted.value = true
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener(visualEditorLogoutEvent, beforeLogout)
  })
  onBeforeUnmount(() => {
    mounted.value = false
    window.removeEventListener('beforeunload', beforeUnload)
    window.removeEventListener(visualEditorLogoutEvent, beforeLogout)
  })
  onBeforeRouteLeave((to) => {
    if (to.path === '/admin/login' || !active.value) return
    if (busy.value) return false
    if (dirty.value) return window.confirm('Rời trang và bỏ những thay đổi chưa lưu?')
  })

  return active
}
