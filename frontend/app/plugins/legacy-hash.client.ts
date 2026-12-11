import { legacyDestination } from '#shared/site-routes'

export default defineNuxtPlugin(() => {
  const router = useRouter()
  function migrateHash() {
    if (router.currentRoute.value.path !== '/') return
    const destination = legacyDestination(window.location.hash)
    if (destination) void router.replace(destination)
  }

  onNuxtReady(() => {
    migrateHash()
    window.addEventListener('hashchange', migrateHash)
  })
})
