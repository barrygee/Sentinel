<template>
  <div class="land-aprs-details"><slot /></div>
</template>

<script setup lang="ts">
/**
 * LandAprsDetails — the frame of an expanded APRS row in the FILTER pane (a
 * station, object or message): its grids are laid out as the accordion's own
 * children, with values a step below the shared 14px size and in capitals.
 */
</script>

<style scoped>
/* Beacon text arrives in whatever case the operator typed, so uppercasing
   keeps the panel looking like the Air pane's all-caps readings rather than a
   mix (the raw frame uppercases itself). `display: contents` keeps the grids
   as direct flex children of the accordion. */
.land-aprs-details {
  display: contents;
  --ba-cell-value-font-size: 13px;
}
.land-aprs-details :deep(.ba-data-cell-value) {
  text-transform: uppercase;
}
</style>
