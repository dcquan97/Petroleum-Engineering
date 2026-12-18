import type { Ref } from 'vue'

type Toast = { id: number, text: string, tone: 'success' | 'error' }

export function useAdminToast() {
  const toast = useState<Toast | null>('cms-admin-toast', () => null)
  const sequence = useState('cms-admin-toast-sequence', () => 0)
  function show(text: string, tone: Toast['tone'] = 'success') {
    if (import.meta.client && text) toast.value = { id: ++sequence.value, text, tone }
  }
  function dismiss(id = toast.value?.id) {
    if (toast.value?.id === id) toast.value = null
  }
  return { toast, show, dismiss }
}

// Keep the inline detail beside the form and announce the toast only once.
export function useAdminFeedback(error: Ref<string>, notice?: Ref<string>) {
  const { show } = useAdminToast()
  watch(error, text => { if (text) show(text, 'error') }, { flush: 'sync' })
  if (notice) watch(notice, text => { if (text) show(text) }, { flush: 'sync' })
}
