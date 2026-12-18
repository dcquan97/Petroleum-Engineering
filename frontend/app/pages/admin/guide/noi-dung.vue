<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
</script>

<template>
  <section class="admin-panel"><h2 class="text-xl font-semibold">Tìm đúng bài cần sửa</h2>
    <ol class="list-decimal space-y-2 pl-5">
      <li>Mở <NuxtLink to="/admin/content" class="site-text-link">Nội dung</NuxtLink>. Nhập một phần tiêu đề, slug hoặc tóm tắt. Danh sách tự cập nhật; không cần nhấn Enter.</li>
      <li>Chọn <strong>Trạng thái</strong> và <strong>Loại</strong> nếu cần thu hẹp kết quả. Đọc nhãn “Có bản công khai” hoặc “Bản nháp” và ngày cập nhật trước khi chọn <strong>Sửa</strong>.</li>
      <li>Nếu có nhiều kết quả, dùng <strong>Trang sau</strong> hoặc <strong>Trang trước</strong>. Nếu không tìm thấy, chọn <strong>Xóa bộ lọc</strong> khi nút xuất hiện, hoặc xóa từ khóa và đưa hai bộ lọc về “Tất cả”.</li>
      <li>Nếu đang tìm hồ sơ giảng viên hoặc công bố, mở <NuxtLink to="/admin/content?scope=academic" class="site-text-link">Học thuật</NuxtLink> thay vì danh sách Nội dung.</li>
    </ol>
  </section>
</template>
