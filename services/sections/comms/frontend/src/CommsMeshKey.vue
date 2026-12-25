<template>
  <MeshMapKey class="comms-mesh-key" :status="status" :ground="ground" />
</template>

<script setup lang="ts">
/**
 * Places the MeshCore package's status strip and legend over the COMMS map, at
 * the bottom left of the part the sidebar leaves visible, and gives it
 * Sentinel's theme colours.
 */
import MeshMapKey from '@sentinel/meshcore/MeshMapKey.vue'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import type { MeshGround } from '@sentinel/meshcore/map/meshPalette'

defineProps<{
  /** The MeshCore sources' status, or null before the first read. */
  status: MeshStatus | null
  /** The basemap on screen. */
  ground: MeshGround
}>()
</script>

<style scoped>
.comms-mesh-key {
  --mesh-ink: var(--ink);
  --mesh-muted-ink: rgba(var(--ink-rgb), 0.7);
  --mesh-accent-ink: var(--accent-text);
  --mesh-panel-bg: var(--panel-bg);
  --mesh-control-bg: var(--surface);

  /* What covers each side of the map. The right-hand rail is always there; the
     sidebar is beside the map from 769px, and over all of it on a phone. */
  --mesh-key-inset-left: 0px;
  --mesh-key-inset-right: 44px;

  position: fixed;
  bottom: calc(var(--footer-height) + 12px);
  left: calc(var(--mesh-key-inset-left) + 12px);
  /* Below the sidebar panel (1002), which covers the map on a phone. */
  z-index: 1001;
  box-sizing: border-box;
  max-width: min(
    480px,
    calc(100vw - var(--mesh-key-inset-left) - var(--mesh-key-inset-right) - 24px)
  );
  max-height: calc(100dvh - var(--nav-height) - var(--footer-height) - 24px);
  font-family: var(--font-primary);
}

@media (min-width: 769px) {
  .comms-mesh-key {
    --mesh-key-inset-left: 44px;
  }

  body[data-sidebar-open] .comms-mesh-key {
    /* Rail (44px) + open panel (386px). */
    --mesh-key-inset-left: 430px;
  }
}
</style>
