<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
</script>

<template>
  <section id="xuat-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xuất bản và gỡ xuất bản</h2>
      <ol v-if="publishing" class="list-decimal space-y-2 pl-5">
        <li>Lưu bản nháp, chọn <strong>Xem trước</strong>, rồi đối chiếu nội dung và nguồn trước khi duyệt.</li>
        <li>Chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong> và xác nhận. Nếu có nút <strong>Mở bài công khai</strong>, mở bài trong cửa sổ chưa đăng nhập để kiểm tra tiêu đề, nội dung và ảnh. Nếu CMS chưa xác minh được bản công khai, chọn <strong>Kiểm tra lại</strong>.</li>
        <li>Chọn <strong>Gỡ xuất bản</strong> và xác nhận để thu hồi bản công khai. Bản nháp tiếp tục chỉnh sửa được.</li>
      </ol>
      <p v-else>Bạn có thể lưu và xem trước bản nháp. Sau khi rà soát, chuyển nội dung cho người xuất bản hoặc quản trị viên site thực hiện duyệt, xuất bản hoặc gỡ xuất bản.</p>
    <AdminGuideIllustration v-if="publishing" image="08-xuat-ban" alt="Khu vực Quy trình sau khi xuất bản, với liên kết Mở bài công khai." caption="Ảnh minh họa: sau khi hệ thống xác nhận bài, mở liên kết để kiểm tra bản công khai." />
      <AdminGuideIllustration image="09-kiem-tra-bai" alt="Bài viết tiếng Anh và ảnh bìa trong cửa sổ không đăng nhập." caption="Bài ví dụ đã mở ở chế độ khách. Đối chiếu tiêu đề, ảnh bìa và đoạn mở đầu với bản nháp; đây không phải một sự kiện có thật." />
  </section>
</template>
