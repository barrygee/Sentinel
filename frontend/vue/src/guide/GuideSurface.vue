<template>
  <div class="guide-surface theme-light light-island" :class="{ 'guide-surface--pinned': pinned }">
    <div class="guide-surface-column">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `GuideSurface` — where the guide page sits: a light page over the map,
 * between the header and the footer like the Settings panel, so both stay in
 * reach. In SDR Manager-only mode (`pinned`) there is no footer, so it runs to
 * the bottom of the window, as that mode's Settings page does.
 */
import '@/assets/lightIsland.css'

defineProps<{
  /** No footer below it (SDR Manager-only mode). */
  pinned?: boolean
}>()
</script>

<style scoped>
/* Same layer as Settings (the map sidebar behind is inert). */
.guide-surface {
  position: fixed;
  top: var(--nav-height);
  bottom: var(--footer-height);
  left: 0;
  right: 0;
  z-index: 10000;
  overflow-y: auto;
  background-color: var(--canvas);
  color: var(--ink);
}

.guide-surface--pinned {
  bottom: 0;
}

/* The global focus ring is the lime accent, which has no contrast on this
   light page; the palette's own ring colour does. The global rule is
   !important, so this must be too. */
.guide-surface :deep(:focus-visible) {
  outline: 2px solid var(--focus-ring) !important;
  outline-offset: 2px !important;
}

/* Phone first: a 16px gutter, widening with the screen. */
.guide-surface-column {
  max-width: 840px;
  padding: 0 16px 80px;
}

@media (min-width: 769px) {
  .guide-surface-column {
    padding: 0 24px 90px;
  }
}

@media (min-width: 1025px) {
  .guide-surface-column {
    padding: 0 44px 110px;
  }
}
</style>
