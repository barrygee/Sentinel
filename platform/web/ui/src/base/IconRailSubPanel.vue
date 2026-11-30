<script setup lang="ts">
/**
 * `IconRailSubPanel` — the grey strip that nests sub-buttons under a rail
 * button: MAP LAYERS' overlay switches (inside `IconRailAccordion`) and Space's
 * AUTO-ROTATE under GLOBE. The default slot holds the sub-buttons, stacked.
 * `id`, `class` and `v-show` fall through to the strip.
 */
</script>

<template>
  <div class="icon-rail-sub-panel">
    <slot />
  </div>
</template>

<style scoped>
/* `--rail-surface`, not `--surface`: a rail and its sub-panels stay dark in the
   light theme, so this grey must NOT follow the palette. */
.icon-rail-sub-panel {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  background: var(--rail-surface);
}

/* Touch screens: hover tooltips aren't useful, and a tap would leave a stuck
   tooltip pill (see IconRail.vue's own rule, which slotted content here doesn't
   inherit). */
@media (max-width: 768px) {
  :slotted([data-tooltip])::before {
    display: none !important;
  }
}
</style>
