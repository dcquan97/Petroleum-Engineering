<script setup lang="ts">
import { canPublish } from '#shared/admin'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
</script>

<template>
  <section id="thu-vien" class="admin-panel">
      <h2 class="text-xl font-semibold">Thư viện tệp</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/media" class="site-text-link">Thư viện tệp</NuxtLink>. Nhập nhãn và tải PNG, JPEG, WebP tĩnh hoặc PDF tối đa 2 MiB. JPEG/WebP được chuyển thành PNG với cạnh dài tối đa 800 px; kiểm tra lại chiều ảnh sau khi tải.</li>
        <li>Tệp mới luôn riêng tư. Dùng <strong>Tải xuống trong quản trị</strong> để kiểm tra. PDF chỉ lưu và tải xuống riêng tư.</li>
        <li v-if="publishing">Chỉ chọn <strong>Xuất bản ảnh</strong> cho PNG đã được phép công khai. Dùng <strong>Gỡ ảnh công khai</strong> để thu hồi ảnh trên website.</li>
        <li v-else>Chuyển yêu cầu công khai ảnh cho người xuất bản hoặc quản trị viên site.</li>
      </ol>
    <AdminGuideIllustration image="06-tai-anh" alt="Thư viện tệp hiện ảnh minh họa ở trạng thái riêng tư sau khi tải lên." caption="Ảnh minh họa: tệp đã tải thành công nhưng chưa xuất hiện trên website." />
  </section>
</template>
