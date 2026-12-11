export default defineNuxtRouteMiddleware(async () => {
  const { refresh } = useAdminApi()
  try {
    const session = await refresh()
    if (session.identity) return
  } catch {
    // The protected page stays unavailable when the session cannot be verified.
  }
  return navigateTo('/admin/login', { replace: true })
})
