<script setup lang="ts">
/**
 * `IconRailSubPanel` — the grey strip that nests sub-buttons under a rail
 * button: MAP LAYERS' overlay switches and Space's VIEW options
 * (both inside `IconRailAccordion`). The default slot holds the sub-buttons, stacked.
 * `id`, `class` and `v-show` fall through to the strip. A strip inside another is
 * drawn set back, so its buttons read as sub-options.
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

/* A strip inside a strip (the grids under GRID, in MAP LAYERS) goes back to the
   plain rail colour, like the left rail's nested sub-buttons (MapSidebar's
   `.msb-rail-subbtn-nested`). In the same grey, its buttons would look like
   neighbours of the one that opened it. */
.icon-rail-sub-panel .icon-rail-sub-panel {
  background: var(--rail-bg);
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
