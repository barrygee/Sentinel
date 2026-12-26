<template>
  <div class="mesh-status-figure">
    <dt class="mesh-status-figure-label">{{ label }}</dt>
    <dd class="mesh-status-figure-value">{{ value }}</dd>
  </div>
</template>

<script setup lang="ts">
/** One figure of the mesh’s status. Its parent is a `<dl>`. */
defineProps<{ label: string; value: string }>()
</script>

<style scoped>
.mesh-status-figure {
  display: grid;
  gap: 4px;
}

.mesh-status-figure-label {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-status-figure-value {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.06em;
  /* Digits of one width, so a changing figure doesn't nudge the rest. */
  font-variant-numeric: tabular-nums;
  color: var(--mesh-ink, #ffffff);
}
</style>
