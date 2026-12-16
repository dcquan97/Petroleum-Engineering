export default defineNuxtRouteMiddleware(async () => {
  // A server-rendered login page already passed this check before hydration.
  if (import.meta.client) {
    const app = useNuxtApp()
    if (app.isHydrating && app.payload.serverRendered) return
  }
  if (import.meta.server && !useRequestHeader('cookie')) return

  const { refresh } = useAdminApi()
  const session = await refresh().catch(() => null)
  if (session?.identity) return navigateTo('/admin/content', { replace: true })
})
