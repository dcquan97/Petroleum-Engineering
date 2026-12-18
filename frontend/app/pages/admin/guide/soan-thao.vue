<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
</script>

<template>
  <section class="admin-panel"><h2 class="text-xl font-semibold">Định dạng bài và gắn ảnh bìa</h2>
    <ol class="list-decimal space-y-2 pl-5">
      <li>Mở <NuxtLink to="/admin/content/new" class="site-text-link">Viết bài</NuxtLink> hoặc sửa một bài đã có. Nếu chỉ thấy ô văn bản thuần, chọn <strong>Bật định dạng bài viết</strong>.</li>
      <li>Chọn đoạn hoặc bôi đen chữ rồi dùng H2/H3, <strong>Đậm</strong>, <strong>Nghiêng</strong> hoặc danh sách. Với nguồn tham khảo, chọn chữ → <strong>Liên kết</strong> → dán URL HTTPS → <strong>Áp dụng</strong>. Dùng <strong>Hoàn tác</strong> nếu thao tác nhầm.</li>
      <li>Chọn <strong>Chọn ảnh bìa</strong>. Chọn ảnh PNG trong thư viện, hoặc nhập nhãn, chọn tệp và bấm <strong>Tải lên ảnh riêng tư</strong>. Nhập <strong>Văn bản thay thế</strong> bằng tiếng Anh, thêm chú thích nếu cần rồi chọn <strong>Áp dụng ảnh bìa</strong>.</li>
      <li>Muốn thay ảnh hoặc sửa mô tả, chọn <strong>Đổi hoặc sửa ảnh bìa</strong>. Nút <strong>Gỡ ảnh bìa</strong> chỉ bỏ ảnh khỏi bài; không xóa tệp khỏi thư viện. Ảnh giữa bài dùng nút <strong>Ảnh nội dung</strong>, không dùng ô ảnh bìa.</li>
      <li>Chọn <strong>Xem trước</strong>, kiểm tra hình và bố cục, đóng xem trước rồi <strong>Lưu bản nháp</strong>. Xem trước không tự lưu. Nếu tài khoản có quyền, công khai ảnh trước khi đăng bài hoặc dùng tùy chọn công khai ảnh bìa cùng bài khi hệ thống hiển thị.</li>
    </ol>
  <AdminGuideIllustration image="07-gan-anh-bia" alt="Bộ chọn ảnh bìa với tên ảnh, văn bản thay thế, chú thích và nút Áp dụng ảnh bìa." caption="Ảnh minh họa: mô tả nội dung ảnh cho người không xem được hình, rồi chọn Áp dụng ảnh bìa." />
  </section>
</template>
