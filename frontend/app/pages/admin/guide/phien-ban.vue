<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
</script>

<template>
  <section id="phien-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xem và khôi phục phiên bản</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở một mục, chọn <strong>Lịch sử phiên bản</strong> và mở phiên bản cần xem.</li>
        <li>Chọn <strong>Khôi phục vào bản nháp</strong> và xác nhận. Nếu có bản công khai, việc khôi phục giữ nguyên bản công khai cho đến lần xuất bản tiếp theo.</li>
      </ol>
    </section>
</template>
