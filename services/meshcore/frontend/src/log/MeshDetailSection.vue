<template>
  <section class="mesh-detail-section" :aria-labelledby="headingId">
    <h3 :id="headingId" class="mesh-detail-section-heading">{{ heading }}</h3>
    <slot />
  </section>
</template>

<script setup lang="ts">
/** One headed part of an opened row. */
import { useId } from 'vue'

defineProps<{ heading: string }>()

const headingId = useId()
</script>

<style scoped>
.mesh-detail-section {
  display: grid;
  gap: 10px;
}

.mesh-detail-section-heading {
  margin: 0;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--mesh-accent-ink, #ffffff);
}
</style>
