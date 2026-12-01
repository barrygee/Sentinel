<template>
  <div
    class="guide-surface"
    :class="{
      'theme-light light-island': theme.settingsTheme === 'light',
      'guide-surface--pinned': pinned,
    }"
  >
    <div class="guide-surface-column">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `GuideSurface` — where the guide page sits: over the map, between the header
 * and the footer like the Settings panel, so both stay in reach. It shares
 * Settings' palette (dark, or light via the same toggle and stored choice,
 * the theme store's `settingsTheme`). In SDR Manager-only mode (`pinned`) there is no footer, so it runs to
 * the bottom of the window, as that mode's Settings page does.
 */
import '@/assets/lightIsland.css'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

defineProps<{
  /** No footer below it (SDR Manager-only mode). */
  pinned?: boolean
}>()

const theme = useThemeStore()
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

/* The palette's own ring colour: lime when dark, and the olive when light,
   where the lime has no contrast. The global rule is !important, so this must
   be too. */
.guide-surface :deep(:focus-visible) {
  outline: 2px solid var(--focus-ring) !important;
  outline-offset: 2px !important;
}

/* The title takes focus when the guide opens, only so a screen reader starts
   there: it is not a control, so it shows no ring. Controls keep theirs. */
.guide-surface :deep(h1[tabindex='-1']:focus-visible) {
  outline: none !important;
}

/* Settings' gutters: 16px on a phone, 44px from 769px. The column spans the
   page, so the tab row's hairline and its buttons reach the right edge; the
   article keeps its own reading measure. */
.guide-surface-column {
  padding: 18px 16px 80px;
}

@media (min-width: 769px) {
  .guide-surface-column {
    padding: 28px 44px 110px;
  }
}
</style>
