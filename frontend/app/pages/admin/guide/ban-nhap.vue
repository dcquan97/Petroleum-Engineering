<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const draftSteps = [
  { title: '1. Tạo bản nháp', instructions: 'Chọn Viết bài. Nhập tiêu đề, tóm tắt và nội dung tiếng Anh. Giữ slug gợi ý nếu phù hợp. Thêm nguồn chính thức và mô tả ảnh. Chọn Lưu bản nháp; chờ thông báo “Đã tạo bản nháp”.', image: '01-viet-bai', alt: 'Biểu mẫu Viết bài với tiêu đề, tóm tắt và nội dung mẫu bằng tiếng Anh.' },
  { title: '2. Mở và xem trước', instructions: 'Từ Nội dung, tìm theo tiêu đề và chọn Sửa. Màn hình báo “Đã mở nội dung”. Chọn Xem trước để kiểm tra bố cục, ảnh và liên kết. Lưu nháp không đưa bài lên website.', image: '03-xem-truoc', alt: 'Hộp xem trước riêng tư hiển thị bài viết mẫu.' },
  { title: '3. Sửa và lưu', instructions: 'Sửa nội dung, rồi chọn Lưu bản nháp. Khi thấy “Đã lưu bản nháp”, thay đổi đã được ghi. Nếu phiên khác đã sửa, sao chép phần đang nhập trước khi tải bản mới để đối chiếu.', image: '04-loi-luu', alt: 'Thông báo lỗi xung đột khi lưu; nội dung đang sửa vẫn xuất hiện trong biểu mẫu.' },
  { title: '4. Xóa bản nháp', instructions: 'Chỉ xóa mục chưa xuất bản. Mở bài, chọn Xóa bản nháp và xác nhận. Sau khi quay lại danh sách, kiểm tra thông báo “Đã xóa bản nháp khỏi danh sách”. Muốn ẩn bài đã đăng, dùng Gỡ xuất bản nếu có quyền.', image: '05-da-xoa-tren-dien-thoai', alt: 'Trên điện thoại, thông báo xác nhận xóa bản nháp vẫn hiện khi quay lại danh sách.' },
]
</script>

<template>
  <section id="ban-nhap" class="admin-panel">
      <h2 class="text-xl font-semibold">Tạo, chỉnh sửa và xem trước</h2>
      <p class="mt-2">Ảnh bên dưới chụp trên giao diện thử nghiệm, dùng dữ liệu minh họa.</p>
      <ol class="mt-4 list-none space-y-6 p-0">
        <li v-for="step in draftSteps" :key="step.image" class="space-y-2">
          <h3 class="font-semibold">{{ step.title }}</h3>
          <p>{{ step.instructions }}</p>
          <figure class="m-0">
            <a :href="`/admin-guide/${step.image}.webp`" class="site-text-link block" target="_blank" rel="noopener">
              <img :src="`/admin-guide/${step.image}.webp`" :alt="step.alt" loading="lazy" decoding="async"
                class="max-h-[32rem] max-w-full rounded-lg border object-contain">
              <span class="sr-only">Mở ảnh minh họa ở thẻ mới</span>
            </a>
          </figure>
        </li>
      </ol>
    </section>
</template>
