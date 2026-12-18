<script setup lang="ts">
import { guidePath, legacyGuidePath, visibleGuideTopics } from '#shared/guide'
definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
const { identity } = useAdminApi()
const route = useRoute()
const router = useRouter()
const topics = computed(() => visibleGuideTopics(identity.value?.role))
const active = computed(() => topics.value.find(t => guidePath(t.slug) === route.path.replace(/\/$/, '')) || topics.value[0])
useSeoMeta({ title: () => active.value?.slug ? active.value.label + ' · Hướng dẫn' : 'Hướng dẫn sử dụng' })
const picker = ref<HTMLDetailsElement>()
watch(() => route.fullPath, () => { if (picker.value) picker.value.open = false })
async function migrateHash() {
  const current = router.currentRoute.value
  if (current.path.replace(/\/$/, '') !== '/admin/guide' || !identity.value) return
  const target = legacyGuidePath(current.hash, identity.value.role)
  if (target) await router.replace(target)
}
onMounted(migrateHash)
watch(() => route.hash, migrateHash)
</script>

<template>
  <article class="guide-shell">
    <header class="guide-head">
      <p class="guide-kicker">Petroleum · Cẩm nang biên tập</p>
      <h1 class="admin-heading">Hướng dẫn sử dụng</h1>
      <p>Mỗi mục hướng dẫn một công việc. Chọn chức năng bạn cần thực hiện.</p>
    </header>
    <nav aria-label="Chuyên mục hướng dẫn" class="guide-nav">
      <ul class="guide-tabs">
        <li v-for="t in topics" :key="t.slug"><NuxtLink :to="guidePath(t.slug)" :aria-current="active?.slug === t.slug ? 'page' : undefined" :class="{ 'is-current': active?.slug === t.slug }">{{ t.label }}</NuxtLink></li>
      </ul>
      <details ref="picker" class="guide-picker">
        <summary><span>Chọn chức năng</span><strong>{{ active?.label }}</strong></summary>
        <ul>
          <li v-for="t in topics" :key="t.slug"><NuxtLink :to="guidePath(t.slug)" :aria-current="active?.slug === t.slug ? 'page' : undefined" :class="{ 'is-current': active?.slug === t.slug }" @click="picker && (picker.open = false)">{{ t.label }}</NuxtLink></li>
        </ul>
      </details>
    </nav>
    <NuxtPage />
  </article>
</template>

<style scoped>
.guide-shell{max-width:60rem;min-width:0;margin-inline:auto;display:grid;gap:1.25rem}
.guide-head{display:grid;gap:.35rem}.guide-head p{margin:0}.guide-kicker{color:var(--pe-link);font-weight:700;font-size:.8rem}
.guide-tabs,.guide-picker ul{display:flex;flex-wrap:wrap;gap:.25rem;list-style:none;margin:0;padding:0}
.guide-tabs{border-bottom:1px solid var(--pe-line);padding-bottom:.5rem}
.guide-nav a{display:flex;align-items:center;min-height:44px;padding:.35rem .75rem;color:inherit;text-decoration:none;border-radius:.4rem}
.guide-nav a:hover{text-decoration:underline}.guide-nav a.is-current{background:#006c70;color:#fff;font-weight:700}
.guide-picker{display:none;background:var(--pe-surf);border:1px solid var(--pe-line);border-radius:.5rem}
.guide-picker summary{padding:.6rem .8rem}.guide-picker summary span{margin-right:.5rem}.guide-picker ul{padding:.35rem;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
@media(max-width:47.99rem){.guide-tabs{display:none}.guide-picker{display:block}.guide-shell{gap:.8rem}.guide-head{gap:.2rem}}
</style>
