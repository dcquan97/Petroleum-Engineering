<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
</script>

<template>
  <div class="space-y-4">
<section class="admin-panel" aria-labelledby="bat-dau-tin-tuc">
      <h2 id="bat-dau-tin-tuc" class="text-xl font-semibold">Đăng tin tiếng Anh đầu tiên</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Chọn <NuxtLink to="/admin/content/new" class="site-text-link">Viết bài</NuxtLink>. Chuẩn bị tiêu đề, tóm tắt, ngày diễn ra và đường dẫn tới nguồn của Khoa hoặc Trường.</li>
        <li>Chọn ảnh được phép sử dụng, thêm mô tả ảnh bằng tiếng Anh, rồi <strong>Lưu bản nháp</strong>. Soát tên riêng, đường dẫn và bố cục ở khung điện thoại trước khi gửi người phụ trách.</li>
        <li v-if="publishing">Khi nội dung và ảnh đã được duyệt, xuất bản ảnh được phép công khai rồi xuất bản bài. Mở mục Tin tức ở cửa sổ chưa đăng nhập để xác nhận bài và ảnh hiện đúng.</li>
        <li v-else>Gửi người có quyền xuất bản kiểm tra bản nháp và ảnh. Lưu bản nháp không đưa bài lên website.</li>
      </ol>
    </section>
    <details class="admin-panel"><summary class="font-semibold">Những tính năng chưa có trong Admin</summary>
      <p>Chưa có quản lý tài khoản và vai trò, dịch tự động, quản lý đối tác, gửi biểu mẫu liên hệ, công khai hoặc đính kèm PDF, xóa tệp khỏi kho hay quản lý phiên bản ảnh.</p>
    </details>
  </div>
</template>
