<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const singleSite = useRuntimeConfig().public.adminSingleSite
</script>

<template>
  <section id="phien" class="admin-panel">
      <h2 class="text-xl font-semibold">Đăng nhập và đăng xuất</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li v-if="singleSite">Ở màn hình Đăng nhập, điền email và mật khẩu được cấp. Không cần nhập mã site.</li>
        <li v-else>Ở màn hình Đăng nhập, điền mã site, email và mật khẩu được cấp.</li>
        <li>Sau khi đăng nhập, kiểm tra site đang làm việc ngay dưới thanh điều hướng.</li>
        <li>Khi kết thúc, mở <strong>Thêm → Đăng xuất</strong>.</li>
      </ol>
    </section>
</template>
