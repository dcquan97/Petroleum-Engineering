<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-guest' })
useSeoMeta({ title: 'Đăng nhập' })
const { request } = useAdminApi()
const form = reactive({ site: '', email: '', password: '' })
const busy = ref(false)
const error = ref('')

async function login() {
  busy.value = true
  error.value = ''
  try {
    await request('session', 'POST', { ...form })
    await navigateTo('/admin/content', { replace: true })
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    form.password = ''
    busy.value = false
  }
}
</script>

<template>
  <section class="admin-panel max-w-xl">
    <h1 class="admin-heading">Đăng nhập</h1>
    <p>Dùng mã site, email và mật khẩu được cấp.</p>
    <form class="admin-form" @submit.prevent="login">
      <label>Mã site <input v-model.trim="form.site" required maxlength="100" autocapitalize="none" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
      <label>Email <input v-model.trim="form.email" type="email" required maxlength="254" autocomplete="username"></label>
      <label>Mật khẩu <input v-model="form.password" type="password" required autocomplete="current-password"></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="admin-button" type="submit" :disabled="busy">{{ busy ? 'Đang đăng nhập…' : 'Đăng nhập' }}</button>
    </form>
  </section>
</template>
