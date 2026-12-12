export const publicPaths = {
  home: '/',
  about: '/about',
  programme: '/programme',
  study: '/study',
  research: '/research',
  people: '/people',
  global: '/global',
  alumni: '/alumni',
  news: '/news',
  impact: '/impact',
  contact: '/contact',
} as const

export type PublicPage = keyof typeof publicPaths

export const publicPages = Object.keys(publicPaths) as PublicPage[]

export function isPublicPage(value: unknown): value is PublicPage {
  return typeof value === 'string' && Object.hasOwn(publicPaths, value)
}

export function isSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
}

export function postPath(slug: string): string | undefined {
  return isSlug(slug) ? `/news/${slug}` : undefined
}

export function legacyDestination(hash: string): string | undefined {
  if (!hash.startsWith('#/')) return
  const segment = hash.slice(2)
  if (!segment) return publicPaths.home
  if (segment === 'admin') return '/admin'
  if (segment.startsWith('post-')) return postPath(segment.slice(5))

  return Object.values(publicPaths).find(path => path === `/${segment}`)
}
