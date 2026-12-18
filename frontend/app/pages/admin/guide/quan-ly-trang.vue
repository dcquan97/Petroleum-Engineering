<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
</script>

<template>
  <section id="quan-ly-trang" class="admin-panel">
      <h2 class="text-xl font-semibold">Quản lý 11 trang cố định</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở <NuxtLink to="/admin/pages" class="site-text-link">Quản lý trang</NuxtLink> và chọn tuyến. Nếu tuyến chưa có bản nháp, lần lưu đầu sẽ tạo bản nháp cho tuyến đó. Nếu bản nháp đã lưu trữ, chọn khôi phục trước.</li>
        <li>Sửa tiêu đề, mô tả và các đoạn văn bổ sung. Với trang chủ, có thể đổi nhãn và ảnh PNG ở đầu trang, sửa tối đa ba nút và sáu thẻ năng lực, rồi sắp xếp hoặc ẩn các khối bên dưới. Khi khối chỉ số được bật, xếp hạng và mốc thành lập hiển thị trạng thái cần xác minh.</li>
        <li>Chuyển giữa bản đang chỉnh sửa và bản đã xuất bản, rồi đổi kích thước xem trước. Khi chưa có bản xuất bản, chế độ đó hiển thị nội dung mặc định. Các liên kết trong khung xem trước được vô hiệu hóa. Có thể xem trước ảnh PNG riêng tư của site sau khi chọn ảnh và nhập văn bản thay thế. Hãy xuất bản ảnh trong thư viện trước khi xuất bản trang.</li>
        <li>Lưu bản nháp để có thể tải lại và tiếp tục sửa. Nếu có xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn tải lại bản đã lưu.</li>
        <li>Nếu cần hoàn tác, chọn một mục trong <strong>Lịch sử phiên bản</strong> và khôi phục vào bản nháp.</li>
        <li v-if="publishing">Sau khi kiểm tra bản nháp đã lưu, chọn <strong>Xuất bản</strong>. Thao tác này đưa bản nháp hiện tại lên website, kể cả bản nháp vừa được khôi phục từ lịch sử.</li>
      </ol>
    </section>
</template>
