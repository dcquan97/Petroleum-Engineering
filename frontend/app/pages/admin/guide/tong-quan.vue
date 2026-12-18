<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
</script>

<template>
  <section class="admin-panel"><h2 class="text-xl font-semibold">Đọc màn hình Tổng quan</h2>
    <ol class="list-decimal space-y-2 pl-5">
      <li>Mở <NuxtLink to="/admin" class="site-text-link">Tổng quan</NuxtLink>. Đọc dòng ngay trên các thẻ thống kê: nếu thấy “Giới hạn 250 mục”, các số bên dưới chỉ dựa trên các mục cập nhật gần nhất.</li>
      <li>Đối chiếu các thẻ <strong>Tổng bài viết</strong>, <strong>Đã xuất bản</strong>, <strong>Bản nháp</strong> và <strong>Trang</strong>. Biểu đồ theo <em>tháng cập nhật</em>, không phải tháng diễn ra sự kiện hoặc lượt xem.</li>
      <li>Trong <strong>Cập nhật gần đây</strong>, chọn tiêu đề để mở đúng bài hoặc trang. Để bắt đầu một bài khác, chọn <strong>Bài viết mới</strong>.</li>
    </ol>
  </section>
</template>
