<template>
  <div class="section-checking-cover" aria-busy="true">
    <span class="sr-only">Loading</span>
  </div>
</template>

<script setup lang="ts">
/**
 * `SectionCheckingCover` — the plain canvas a section shows while it is still
 * finding out whether it can draw anything (are there map tiles, is there
 * satellite data?). Showing the section first and then dropping a "nothing to
 * show" card on top of it would flash the map and its rails, so until the
 * answer arrives there is only the empty canvas, with the map chrome hidden
 * the same way `NoDataOverlay` hides it.
 */
import { onMounted, onUnmounted } from 'vue'
import { acquireNoDataChrome, releaseNoDataChrome } from '@sentinel/ui/overlays/NoDataOverlay.vue'

onMounted(acquireNoDataChrome)
onUnmounted(releaseNoDataChrome)
</script>

<style scoped>
/* The same box as NoDataOverlay's: between the nav bar and the footer. */
.section-checking-cover {
  position: fixed;
  top: var(--nav-height);
  bottom: var(--footer-height);
  left: 0;
  right: 0;
  z-index: 500;
  background-color: var(--canvas);
}
</style>
