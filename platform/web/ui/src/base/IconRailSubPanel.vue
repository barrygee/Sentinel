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

/* A strip inside a strip (the grids under GRID, in MAP LAYERS) steps back towards
   the rail's own colour, and a bar down its left edge ties its buttons to the one
   that opened it. Without this they look like that button's neighbours. The bar is
   drawn over the buttons, because their own fills would cover a border or shadow. */
.icon-rail-sub-panel .icon-rail-sub-panel {
  position: relative;
  background: color-mix(in srgb, var(--rail-surface) 35%, var(--rail-bg));
}

.icon-rail-sub-panel .icon-rail-sub-panel::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 1;
  width: 3px;
  background: rgba(var(--rail-ink-rgb), 0.55);
  pointer-events: none;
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
