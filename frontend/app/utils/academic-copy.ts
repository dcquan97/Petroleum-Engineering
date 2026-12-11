import type { AcademicKind } from '#shared/academic'
import type { ItemKind, ReviewState } from '#shared/admin'

export const academicNames: Record<AcademicKind, string> = {
  faculty: 'Faculty profile',
  programme: 'Programme information',
  research_theme: 'Research theme',
  publication: 'Publication',
  impact_indicator: 'Impact indicator',
}

export const kindLabels: Record<ItemKind, string> = {
  post: 'Bài viết',
  page: 'Trang',
  faculty: 'Hồ sơ giảng viên',
  programme: 'Thông tin chương trình',
  research_theme: 'Hướng nghiên cứu',
  publication: 'Công bố',
  impact_indicator: 'Chỉ số tác động',
}

export const detailLabels: Record<AcademicKind, string> = {
  faculty: 'Chức danh hoặc lĩnh vực',
  programme: 'Bậc học hoặc lĩnh vực',
  research_theme: 'Lĩnh vực nghiên cứu',
  publication: 'Trích dẫn hoặc thông tin xuất bản',
  impact_indicator: 'Giá trị, đơn vị và kỳ báo cáo',
}

export const reviewLabels: Record<ReviewState, string> = {
  draft: 'Chưa gửi duyệt',
  pending: 'Đang chờ duyệt minh chứng',
  approved: 'Minh chứng đã duyệt',
}
