<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin-guest' })
useSeoMeta({ title: 'Đăng nhập' })
const { request } = useAdminApi()
const singleSite = useRuntimeConfig().public.adminSingleSite
const form = reactive({ site: '', email: '', password: '' })
const busy = ref(false)
const reveal = ref(false)
const error = ref('')

async function login() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const credentials = { email: form.email, password: form.password }
    await request('session', 'POST', singleSite ? credentials : { ...credentials, site: form.site })
    await navigateTo('/admin/content', { replace: true })
  } catch (cause) {
    error.value = adminError(cause)
  } finally {
    reveal.value = false
    form.password = ''
    busy.value = false
  }
}
</script>

<template>
  <section class="admin-panel admin-login">
    <div class="login-brand">
      <img src="/brand/dut.webp" alt="DUT" width="56" height="56">
      <div>Đại học Đà Nẵng<strong>Trường Đại học Bách khoa</strong></div>
    </div>
    <h1 class="admin-heading">Đăng nhập</h1>
    <p>Quản trị website Kỹ thuật Dầu khí</p>
    <form class="admin-form" @submit.prevent="login">
      <template v-if="!singleSite">
        <label>Mã site <input v-model.trim="form.site" aria-describedby="site-hint" required maxlength="100" autocapitalize="none" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
        <small id="site-hint">Mã site là mã website do quản trị viên cấp cho đơn vị của anh/chị.</small>
      </template>
      <label>Email <input v-model.trim="form.email" type="email" required maxlength="254" autocomplete="username"></label>
      <div>
        <label for="admin-password">Mật khẩu</label>
        <div class="login-password">
          <input id="admin-password" v-model="form.password" :type="reveal ? 'text' : 'password'" required autocomplete="current-password">
          <button type="button" aria-controls="admin-password" :aria-pressed="reveal" @click="reveal = !reveal">{{ reveal ? 'Ẩn' : 'Hiện' }}</button>
        </div>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else-if="busy" class="sr-only" role="status">Đang kiểm tra thông tin đăng nhập…</p>
      <button class="admin-button" type="submit" :disabled="busy">{{ busy ? 'Đang đăng nhập…' : 'Đăng nhập' }}</button>
    </form>
  </section>
</template>
