export const healthPaths = {
  live: '/api/v1/health/live',
  ready: '/api/v1/health/ready',
} as const

export type HealthCheck = keyof typeof healthPaths
export type HealthResponse = { status: 'ok' | 'unavailable' }

export function isHealthyResponse(value: unknown): value is { status: 'ok' } {
  return typeof value === 'object' && value !== null && 'status' in value && value.status === 'ok'
}
