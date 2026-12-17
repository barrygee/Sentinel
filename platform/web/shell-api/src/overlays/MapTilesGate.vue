<template>
  <SectionCheckingCover v-if="needsTiles && tilesState === 'checking'" />
  <NoMapTilesOverlay v-else-if="needsTiles && tilesState === 'missing'" :domain="domain" />
  <slot v-else />
</template>

<script setup lang="ts">
/**
 * `MapTilesGate` — wraps everything a section shows on its map, and shows it
 * only once map tiles are known to exist. Until the offline-maps status has
 * answered it shows a plain canvas; with no tiles it shows the "no map tiles"
 * card *instead of* the section, so nothing behind the card is mounted, drawn
 * or fetching.
 *
 * The card comes before a section's own "no source" cards (maps first, then
 * radios, the getting-started order): those live inside the slot.
 */
import SectionCheckingCover from '@sentinel/ui/overlays/SectionCheckingCover.vue'
import NoMapTilesOverlay from '@sentinel/shell-api/overlays/NoMapTilesOverlay.vue'
import { useMapTilesState } from '@sentinel/shell-api/overlays/useMapTilesState'

withDefaults(
  defineProps<{
    /** The section, for the card's heading (e.g. `air`). */
    domain: string
    /**
     * False when what the slot shows draws no tiles (Space's 3D globe), so it
     * shows whatever the tile state.
     */
    needsTiles?: boolean
  }>(),
  { needsTiles: true },
)

const tilesState = useMapTilesState()
</script>
