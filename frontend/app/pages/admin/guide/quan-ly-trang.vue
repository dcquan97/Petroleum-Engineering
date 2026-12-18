<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
</script>
<template>
  <section class="admin-panel" aria-labelledby="guide-pages-title">
    <h2 id="guide-pages-title" class="text-xl font-semibold">Chỉnh sửa trang</h2>
    <p>Dùng khi muốn cập nhật một trang có sẵn, chẳng hạn trang giới thiệu. Lưu nháp không thay đổi trang người đọc đang thấy.</p>
    <ol class="guide-steps">
      <li><h3>Mở đúng trang</h3><p>Vào <NuxtLink class="site-text-link" to="/admin/pages">Quản lý trang</NuxtLink>, nhìn đường dẫn dưới tên trang rồi chọn trang cần sửa. Nếu chưa có bản nháp, lần lưu đầu tiên sẽ tạo bản nháp.</p></li>
      <li><h3>Sửa nội dung và xem trước</h3><p>Sửa tiêu đề, mô tả hoặc nội dung bổ sung bằng tiếng Anh; dùng một dòng trống để tách đoạn. Ở <strong>Phiên bản xem trước</strong>, chọn <strong>Bản đang chỉnh sửa</strong> để xem thay đổi trước khi lưu.</p>
        <AdminGuideIllustration image="v7-chinh-sua-trang" alt="Hai ô Tiêu đề đầu trang và Mô tả trong trình sửa trang giới thiệu." caption="Đổi tiêu đề và phần giới thiệu ngay trong hai ô này." /></li>
      <li><h3>Lưu và kiểm tra bản nháp</h3><p>Chọn <strong>Lưu bản nháp</strong> và chờ “Đã lưu bản nháp”. Nếu có báo lỗi, giữ lại phần vừa nhập và xử lý theo thông báo trước khi tải lại.</p>
        <AdminGuideIllustration image="v7-luu-trang" alt="Nút Lưu bản nháp, trạng thái xuất bản và lựa chọn phiên bản xem trước." caption="Lưu bản nháp trước; xem trạng thái để biết trang đã được công khai hay chưa." /></li>
      <li><h3>Đưa thay đổi lên website</h3><p v-if="canPublish(identity?.role)">Kiểm tra bản nháp đã lưu, chọn <strong>Xuất bản</strong> rồi xác nhận. Mở đường dẫn của trang ở cửa sổ không đăng nhập để kiểm tra nội dung mới.</p>
        <p v-else>Tài khoản biên tập chỉ lưu nháp. Gửi tên và đường dẫn của trang cho người có quyền xuất bản; sau khi được duyệt, mở lại trang công khai để kiểm tra.</p></li>
    </ol>
  </section>
</template>
