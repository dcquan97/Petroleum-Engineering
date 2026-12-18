<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
if (identity.value?.role !== 'site_admin') await navigateTo('/admin/guide', { replace: true })
</script>

<template>
  <section v-if="identity?.role === 'site_admin'" id="website" class="admin-panel">
      <h2 class="text-xl font-semibold">Website và menu</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/website" class="site-text-link">Website và menu</NuxtLink> để đổi tên website, mô tả SEO trang chủ, banner và liên hệ đã duyệt.</li>
        <li>Chọn logo/banner từ thư viện PNG của site. Mô tả banner bằng chữ hiển thị hoặc văn bản thay thế, rồi xuất bản ảnh trong thư viện trước khi xuất bản cài đặt.</li>
        <li>Chọn <strong>Tạo menu riêng</strong>, thêm nhãn và tuyến công khai hoặc URL HTTPS. Dùng <strong>Lên</strong>, <strong>Xuống</strong> và ô <strong>Hiện mục</strong> để sắp thứ tự và ẩn mục.</li>
        <li>Chọn một trong 11 tuyến và chuyển giữa cài đặt đang chỉnh sửa và cài đặt đã xuất bản. Nội dung của tuyến lấy từ bản đã xuất bản hoặc nội dung mặc định. Để xem trước thay đổi văn bản của tuyến, mở <strong>Quản lý trang</strong>.</li>
        <li>Lưu bản nháp, rà lại URL và ảnh, chọn <strong>Xuất bản cài đặt</strong>, rồi kiểm tra website công khai. Có thể chọn <strong>Dùng menu mặc định</strong> rồi xuất bản lại.</li>
        <li>Nếu gặp xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn <strong>Tải lại bản đã lưu</strong>.</li>
      </ol>
    </section>
</template>
