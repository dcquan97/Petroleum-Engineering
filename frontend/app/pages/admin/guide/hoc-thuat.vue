<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
</script>

<template>
  <section id="hoc-thuat" class="admin-panel">
      <h2 class="text-xl font-semibold">Học thuật và minh chứng</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/content?scope=academic" class="site-text-link">Học thuật</NuxtLink>, chọn <strong>Tạo bản nháp</strong> và chọn hồ sơ giảng viên, thông tin chương trình, hướng nghiên cứu, công bố hoặc chỉ số tác động.</li>
        <li>Nhập thông tin có thể kiểm chứng, tên nguồn và URL HTTPS. Chỉ ghi tên, học hàm, DOI hoặc đơn vị khi đã đối chiếu nguồn; với chỉ số tác động, ghi rõ giá trị, đơn vị và kỳ báo cáo. Không nhập số liệu xếp hạng chưa xác minh.</li>
        <li>Lưu, chọn <strong>Xem trước</strong> để kiểm tra và chọn <strong>Gửi duyệt</strong>. Hồ sơ chờ duyệt chưa công khai.</li>
        <template v-if="publishing">
          <li>Mở hồ sơ chờ duyệt, đối chiếu nguồn, chọn <strong>Duyệt minh chứng</strong> hoặc <strong>Trả về bản nháp</strong>. Hệ thống ghi người và thời điểm duyệt.</li>
          <li>Sau khi duyệt, chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong>. Kiểm tra mục People, Programme, Research hoặc Impact trên website.</li>
        </template>
        <li v-else>Chuyển hồ sơ cho người xuất bản hoặc quản trị viên site để đối chiếu minh chứng và xuất bản.</li>
        <li>Sửa nội dung, nguồn hoặc khôi phục một bản nháp khác sẽ cần duyệt lại. Bản công khai trước đó giữ nguyên cho đến khi xuất bản lại hoặc gỡ.</li>
      </ol>
    </section>
</template>
