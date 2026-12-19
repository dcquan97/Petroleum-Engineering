/** URLs copied from older handbooks must never point people to obsolete instructions. */
export const guideTopics = [
  { slug: 'quan-ly-trang', label: 'Chỉnh sửa trang' },
  { slug: 'dang-bai', label: 'Viết và đăng bài' },
] as const
type GuideSlug = (typeof guideTopics)[number]['slug']
export const guidePath = (slug: GuideSlug) => '/admin/guide/' + slug
const legacyTopics: ReadonlyMap<string, GuideSlug> = new Map([
  ...['phien', 'tong-quan', 'phien-ban', 'hoc-thuat', 'website'].map(key => [key, 'quan-ly-trang'] as const),
  ...['noi-dung', 'ban-nhap', 'soan-thao', 'thu-vien', 'xuat-ban'].map(key => [key, 'dang-bai'] as const),
])

export function legacyGuideRoute(slug: unknown) {
  const match = typeof slug === 'string' ? legacyTopics.get(slug) : undefined
  return match ? guidePath(match) : undefined
}

export function legacyGuidePath(hash: string) {
  const key = hash.startsWith('#') ? hash.slice(1) : hash
  if (key === 'quan-ly-trang' || key === 'dang-bai') return guidePath(key)
  return key === 'bat-dau-tin-tuc' ? guidePath('dang-bai') : legacyGuideRoute(key)
}
