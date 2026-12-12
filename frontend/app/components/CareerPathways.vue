<script setup lang="ts">
const steps = ['Laboratory', 'Field visits', 'Internship', 'Capstone']
</script>

<template>
  <section class="career-panel">
    <h2>From classroom to industry</h2>
    <p>Examples of ways to apply engineering knowledge in practice. Confirm opportunities with the programme before planning your studies.</p>
    <ol class="career-steps">
      <li v-for="(step, index) in steps" :key="step"><span aria-hidden="true">{{ index + 1 }}</span>{{ step }}</li>
    </ol>
    <p><strong>Career pathways:</strong> process engineer · operations engineer · HSE engineer · integrity engineer · energy engineer</p>
  </section>
</template>
