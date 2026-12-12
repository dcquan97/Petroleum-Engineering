<script setup lang="ts">
import type { HomeSection, HomeSettings } from '#shared/visual-page'
import type { MediaAsset } from '#shared/website'

defineProps<{ media: MediaAsset[] }>()
const home = defineModel<HomeSettings>({ required: true })
const labels: Record<HomeSection, string> = {
  stats: 'Chỉ số và chủ đề', banner: 'Banner website', body: 'Nội dung bổ sung',
  competencies: 'Sáu năng lực', pathways: 'Nghề nghiệp và hợp tác',
}

function move(index: number, step: number) {
  const sections = home.value.sections
  const entry = sections[index]
  const other = sections[index + step]
  if (!entry || !other) return
  sections[index] = other
  sections[index + step] = entry
}
</script>

<template>
  <details class="admin-panel">
    <summary class="cursor-pointer font-semibold">Hero và nút hành động</summary>
    <div class="space-y-3 pt-3">
      <label>Nhãn hero <input v-model="home.heroLabel" maxlength="70"></label>
      <label>Ảnh hero PNG
        <select v-model="home.heroImage">
          <option value="">Dùng minh họa mặc định</option>
          <option v-for="asset in media" :key="asset.key" :value="asset.key">{{ asset.label }}{{ asset.published ? '' : ' (riêng tư)' }}</option>
        </select>
      </label>
      <label v-if="home.heroImage">Mô tả ảnh hero <input v-model="home.heroAlt" maxlength="180" required></label>
      <div v-for="(action, index) in home.actions" :key="index" class="space-y-2">
        <label>Nhãn nút {{ index + 1 }} <input v-model.trim="action.label" maxlength="70" required></label>
        <label>Đích nút {{ index + 1 }} <input v-model.trim="action.target" maxlength="2048" placeholder="/study" required></label>
        <button type="button" class="admin-button" @click="home.actions.splice(index, 1)">Xóa nút {{ index + 1 }}</button>
      </div>
      <button type="button" class="admin-button" :disabled="home.actions.length >= 3"
        @click="home.actions.push({ label: '', target: '' })">Thêm nút</button>
      <p>Dùng tuyến trong danh mục hoặc URL HTTPS. Cần xuất bản ảnh qua thư viện trước khi xuất bản trang.</p>
    </div>
  </details>

  <details class="admin-panel">
    <summary class="cursor-pointer font-semibold">Sáu thẻ năng lực</summary>
    <div class="space-y-3 pt-3">
      <label>Tiêu đề nhóm <input v-model="home.competencyTitle" maxlength="100" required></label>
      <label>Giới thiệu nhóm <textarea v-model="home.competencyIntro" maxlength="350" rows="2" /></label>
      <div v-for="(card, index) in home.cards" :key="index" class="space-y-2">
        <label>Tiêu đề thẻ {{ index + 1 }} <input v-model="card.title" maxlength="100" required></label>
        <label>Mô tả thẻ {{ index + 1 }} <textarea v-model="card.description" maxlength="350" rows="2" required /></label>
      </div>
    </div>
  </details>

  <details class="admin-panel">
    <summary class="cursor-pointer font-semibold">Hiển thị và thứ tự khối</summary>
    <ol class="space-y-3 pt-3">
      <li v-for="(section, index) in home.sections" :key="section.kind" class="flex flex-wrap items-center gap-2">
        <label class="!inline-flex !items-center !gap-2">
          <input v-model="section.visible" type="checkbox" class="!min-h-0 !w-auto"> {{ labels[section.kind] }}
        </label>
        <button type="button" class="admin-button" :disabled="index === 0" :aria-label="`Đưa ${labels[section.kind]} lên`" @click="move(index, -1)">Lên</button>
        <button type="button" class="admin-button" :disabled="index === home.sections.length - 1"
          :aria-label="`Đưa ${labels[section.kind]} xuống`" @click="move(index, 1)">Xuống</button>
      </li>
    </ol>
  </details>
</template>
