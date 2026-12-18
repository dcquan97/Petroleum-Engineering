<script setup lang="ts">
import { guidePath, guideTopics } from '#shared/guide'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const route = useRoute()
const active = computed(() => guideTopics.find(t => guidePath(t.slug) === route.path.replace(/\/$/, '')) ?? guideTopics[0])
useSeoMeta({ title: () => active.value.label + ' · Cẩm nang biên tập' })
</script>

<template>
  <article class="guide-shell">
    <header class="guide-head">
      <p class="guide-kicker">Petroleum · Dành cho giảng viên</p>
      <h1 class="admin-heading">Cẩm nang biên tập</h1>
      <p>Chọn công việc cần làm. Ảnh minh họa dùng dữ liệu mẫu; nhấn vào ảnh để xem kích thước gốc.</p>
    </header>
    <nav aria-label="Chuyên mục hướng dẫn">
      <ul class="guide-tabs">
        <li v-for="t in guideTopics" :key="t.slug"><NuxtLink :to="guidePath(t.slug)" :aria-current="active.slug === t.slug ? 'page' : undefined">{{ t.label }}</NuxtLink></li>
      </ul>
    </nav>
    <NuxtPage />
  </article>
</template>

<style scoped>
.guide-shell{width:100%;max-width:55rem;min-width:0;margin-inline:auto;display:grid;gap:1rem}.guide-head{display:grid;gap:.38rem}.guide-head p{margin:0}.guide-kicker{color:var(--pe-link);font-weight:700;font-size:.84rem}
.guide-tabs{display:flex;flex-wrap:wrap;list-style:none;gap:.35rem;margin:0;padding:0 0 .55rem;border-bottom:1px solid var(--pe-line)}
.guide-tabs a{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:.55rem;border:1px solid var(--pe-line);padding:.45rem .9rem;background:var(--pe-surf);color:inherit;font-weight:650;text-decoration:none;text-align:center;line-height:1.25}
.guide-tabs a:hover{text-decoration:underline}.guide-tabs a[aria-current=page]{color:white;background:#006568;border-color:#006568}
.guide-shell :deep(.guide-steps){margin:0;list-style:none;padding:0;counter-reset:step}
.guide-shell :deep(.guide-steps > li){counter-increment:step;min-width:0;padding:.95rem 0}
.guide-shell :deep(.guide-steps > li + li){border-top:1px solid var(--pe-line)}
.guide-shell :deep(.guide-steps h3){font-size:1.06rem;font-weight:700;line-height:1.5;margin:0 0 .35rem}
.guide-shell :deep(.guide-steps h3::before){content:counter(step) ".";color:var(--pe-link);margin-right:.5rem}
.guide-shell :deep(.guide-steps p){line-height:1.58;max-width:72ch}
@media(max-width:36rem){.guide-tabs{display:grid;grid-template-columns:1fr 1fr}.guide-tabs a{padding-inline:.25rem;font-size:.94rem}.guide-shell{gap:.7rem}}
</style>
