<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
</script>
<template>
  <section class="admin-panel" aria-labelledby="guide-posts-title">
    <h2 id="guide-posts-title" class="text-xl font-semibold">Viết và đăng bài</h2>
    <p>Từ bản nháp đến bài tin có ảnh trên website Khoa.</p>
    <ol class="guide-steps">
      <li><h3>Tạo bài hoặc mở bài cần sửa</h3><p>Chọn <NuxtLink class="site-text-link" to="/admin/content/new">Viết bài</NuxtLink>. Nhập tiêu đề, tóm tắt và nội dung bằng tiếng Anh; thêm liên kết nguồn cho số liệu hoặc sự kiện. Để sửa bài cũ, vào <NuxtLink class="site-text-link" to="/admin/content">Nội dung</NuxtLink>, tìm tiêu đề rồi chọn <strong>Sửa</strong>.</p>
        <AdminGuideIllustration image="v7-viet-nhap" alt="Tiêu đề và tóm tắt của bản tin nghiên cứu mẫu trong biểu mẫu viết bài." caption="Tiêu đề nêu sự kiện; phần tóm tắt cho biết điểm chính trước khi người đọc mở bài." /></li>
      <li><h3>Thêm ảnh bìa</h3><p>Chọn <strong>Chọn ảnh bìa</strong>, chọn ảnh sẵn có hoặc tải ảnh được phép sử dụng. Nhập <strong>Văn bản thay thế</strong> bằng tiếng Anh, thêm chú thích nếu cần rồi chọn <strong>Áp dụng ảnh bìa</strong>.</p>
        <AdminGuideIllustration image="v7-anh-bia" alt="Văn bản thay thế, chú thích và nút Áp dụng ảnh bìa trong bộ chọn ảnh." caption="Mô tả điều ảnh thể hiện, không dùng tên tệp thay cho mô tả." /></li>
      <li><h3>Xem trước rồi lưu</h3><p>Chọn <strong>Xem trước</strong>, đối chiếu ảnh, bố cục và nguồn. Đóng cửa sổ xem trước, chọn <strong>Lưu bản nháp</strong> và chờ thông báo đã tạo hoặc đã lưu. Nếu lưu lỗi, bài chưa được ghi; giữ lại nội dung và sửa theo thông báo.</p></li>
      <li><h3>Đăng và kiểm tra bài công khai</h3>
        <template v-if="canPublish(identity?.role)"><p>Khi bài đã được duyệt, bảo đảm ảnh được phép công khai. Nếu có tùy chọn công khai ảnh bìa cùng bài, chọn tùy chọn đó; nếu không, ảnh phải được xuất bản riêng trước. Nhấn <strong>Xuất bản</strong> (hoặc <strong>Xuất bản lại</strong> khi sửa bài đã đăng) và xác nhận.</p>
          <AdminGuideIllustration image="08-xuat-ban-ro-net" alt="Khu vực Quy trình với thông báo đã xuất bản, liên kết Mở bài công khai và các nút bản công khai." caption="Khi bài đã đăng, chọn Mở bài công khai để đối chiếu lại tiêu đề và ảnh ở cửa sổ không đăng nhập." />
          <p>Nếu cần thu hồi bài đang hiển thị, chọn <strong>Gỡ xuất bản</strong> và xác nhận. Thao tác này giữ lại bản nháp.</p></template>
        <p v-else>Tài khoản biên tập không có nút Xuất bản. Gửi bản nháp đã lưu cho người có quyền duyệt và xuất bản. Sau khi người duyệt xác nhận, kiểm tra tiêu đề, ảnh và nội dung trong mục Tin tức ở cửa sổ không đăng nhập.</p>
      </li>
    </ol>
  </section>
</template>
