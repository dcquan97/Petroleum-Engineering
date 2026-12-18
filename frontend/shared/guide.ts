/** Stable Vietnamese guide paths: bookmarks and in-app help share this allowlist. */
export const guideTopics = [
  { slug: '', label: 'Bắt đầu' },
  { slug: 'phien', label: 'Đăng nhập' },
  { slug: 'tong-quan', label: 'Tổng quan' },
  { slug: 'noi-dung', label: 'Tìm nội dung' },
  { slug: 'ban-nhap', label: 'Bản nháp' },
  { slug: 'soan-thao', label: 'Soạn thảo và ảnh bìa' },
  { slug: 'thu-vien', label: 'Thư viện tệp' },
  { slug: 'xuat-ban', label: 'Xuất bản' },
  { slug: 'hoc-thuat', label: 'Học thuật' },
  { slug: 'quan-ly-trang', label: 'Quản lý trang' },
  { slug: 'phien-ban', label: 'Phiên bản' },
  { slug: 'website', label: 'Website và menu' },
] as const
export const guidePath = (slug: string) => slug ? '/admin/guide/' + slug : '/admin/guide'
export const visibleGuideTopics = (role?: string) => guideTopics.filter(t => t.slug !== 'website' || role === 'site_admin')
export function legacyGuidePath(hash: string, role?: string) {
  const slug = hash.slice(1)
  if (slug === 'bat-dau-tin-tuc') return guidePath('')
  if (!slug || !guideTopics.some(t => t.slug === slug)) return
  return guidePath(visibleGuideTopics(role).some(t => t.slug === slug) ? slug : '')
}
