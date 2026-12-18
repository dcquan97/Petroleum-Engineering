/** URLs copied from older handbooks must never point people to obsolete instructions. */
export const guideTopics = [
  { slug: 'quan-ly-trang', label: 'Chỉnh sửa trang' },
  { slug: 'dang-bai', label: 'Viết và đăng bài' },
] as const
type GuideSlug = (typeof guideTopics)[number]['slug']
export const guidePath = (slug: GuideSlug) => '/admin/guide/' + slug
const legacyTopics: ReadonlyMap<string, GuideSlug> = new Map([
  ...['quan-ly-trang', 'phien', 'tong-quan', 'phien-ban', 'hoc-thuat', 'website'].map(key => [key, 'quan-ly-trang'] as const),
  ...['dang-bai', 'bat-dau-tin-tuc', 'noi-dung', 'ban-nhap', 'soan-thao', 'thu-vien', 'xuat-ban'].map(key => [key, 'dang-bai'] as const),
])
export function legacyGuidePath(hash: string) {
  const key = hash.startsWith('#') ? hash.slice(1) : hash
  const match = legacyTopics.get(key)
  return match ? guidePath(match) : undefined
}
