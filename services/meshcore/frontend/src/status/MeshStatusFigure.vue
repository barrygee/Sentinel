<template>
  <div class="mesh-status-figure">
    <dt class="mesh-status-figure-label">{{ label }}</dt>
    <dd class="mesh-status-figure-value">{{ value }}</dd>
  </div>
</template>

<script setup lang="ts">
/** One figure of the status strip. Its parent is a `<dl>`. */
defineProps<{ label: string; value: string }>()
</script>

<style scoped>
.mesh-status-figure {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.mesh-status-figure-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-status-figure-value {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  /* Digits of one width, so a changing figure doesn't nudge the rest. */
  font-variant-numeric: tabular-nums;
  color: var(--mesh-ink, #ffffff);
}
</style>
