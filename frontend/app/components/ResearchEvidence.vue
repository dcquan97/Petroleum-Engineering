<script setup lang="ts">
import type { PublicRecord } from '#shared/public-content'
import { filterEvidence, publicationReviewCounts, reviewYear } from '#shared/parity-data'
import { academicNames } from '~/utils/academic-copy'

const props = defineProps<{ records: PublicRecord[], preview?: boolean }>()
const evidenceTitle = useId()
const kind = ref('')
const year = ref('')
const filtered = computed(() => filterEvidence(props.records, kind.value, year.value))
const years = computed(() => [...new Set(props.records.map(reviewYear).filter(Boolean))].sort().reverse())
const counts = computed(() => publicationReviewCounts(props.records))
const maxCount = computed(() => Math.max(1, ...counts.value.map(([, count]) => count)))
</script>

<template>
  <section class="space-y-4" :aria-labelledby="evidenceTitle">
    <h2 :id="evidenceTitle">Research evidence</h2>
    <div v-if="counts.length" class="site-card">
      <h3>Publications by evidence review year</h3>
      <ul class="space-y-2">
        <li v-for="[reviewed, count] in counts" :key="reviewed" class="grid grid-cols-[3rem_1fr_2rem] items-center gap-3">
          <span>{{ reviewed }}</span><meter class="w-full" :value="count" :max="maxCount" :aria-label="reviewed" /><span>{{ count }}</span>
        </li>
      </ul>
      <p>Counts describe the published records shown here.</p>
    </div>
    <div class="parity-filters">
      <label>Record type
        <select v-model="kind"><option value="">All types</option><option value="research_theme">Research theme</option><option value="publication">Publication</option></select>
      </label>
      <label>Evidence review year
        <select v-model="year"><option value="">All review years</option><option v-for="item in years" :key="item">{{ item }}</option></select>
      </label>
    </div>
    <p v-if="!filtered.length" class="site-note" role="status">No matching published records.</p>
    <div v-else class="site-table-wrap" tabindex="0" role="region" aria-label="Published research evidence">
      <table class="site-table">
        <thead><tr><th scope="col">Title</th><th scope="col">Type</th><th scope="col">Reviewed</th><th scope="col">Evidence</th></tr></thead>
        <tbody>
          <tr v-for="record in filtered" :key="`${record.academic?.kind}:${record.slug}`">
            <th scope="row">
              {{ record.title }}
              <p class="font-normal">{{ record.summary }}</p>
              <details v-if="record.paragraphs.length"><summary>Details</summary><p v-for="(paragraph, index) in record.paragraphs" :key="index">{{ paragraph }}</p></details>
            </th>
            <td>{{ record.academic ? academicNames[record.academic.kind] : '' }}<p v-if="record.academic?.detail">{{ record.academic.detail }}</p></td>
            <td><time v-if="record.academic" :datetime="record.academic.reviewedAt">{{ record.academic.reviewedAt.slice(0, 10) }}</time></td>
            <td><PublicLink v-if="record.sourceUrl" :to="record.sourceUrl" :preview="preview" external class="site-text-link">{{ record.academic?.evidenceSource }}</PublicLink></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
