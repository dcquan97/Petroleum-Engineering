import { healthPaths, isHealthyResponse } from '#shared/health'
import type { HealthCheck, HealthResponse } from '#shared/health'

export function useApiHealth(check: HealthCheck) {
  return useAsyncData<HealthResponse>(`api-health-${check}`, async () => {
    try {
      const response = await $fetch<unknown>(healthPaths[check], { retry: 0 })
      return { status: isHealthyResponse(response) ? 'ok' : 'unavailable' }
    } catch {
      return { status: 'unavailable' }
    }
  })
}
