export default defineNuxtRouteMiddleware(() => {
  if (useAdminApi().identity.value?.role !== 'site_admin') return navigateTo('/admin/content', { replace: true })
})
