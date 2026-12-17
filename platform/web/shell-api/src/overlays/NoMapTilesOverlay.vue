<template>
  <NoDataOverlay
    v-if="mapTilesMissing"
    :domain="domain"
    :keep-map-chrome="keepMapChrome"
    title="No map tiles downloaded."
    message="The map has nothing to draw until you download map tiles. Choose an area under Settings › App Settings › Offline Maps, or press WHOLE WORLD there, to continue."
    @open-settings="openOfflineMaps"
  />
</template>

<script setup lang="ts">
/**
 * `NoMapTilesOverlay` — the card that covers a section's map while no map
 * tiles exist: no downloaded area and no base archive. A fresh install starts
 * this way, and without tiles the map is a plain background.
 *
 * Air, Sea, Land and Space's flat map mount it (Space's globe needs no
 * download). It comes before a section's own "no source" card, following the
 * getting-started order: maps first, then radios — the section hides its card
 * while `useMapTilesMissing()` is true. The card goes away by itself when a
 * download finishes, because the offline-maps store refreshes its status then.
 */
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useMapTilesMissing } from '@sentinel/shell-api/overlays/useMapTilesMissing'

defineProps<{
  /** The section the card covers, shown as its heading (e.g. `air`). */
  domain: string
  /**
   * Leave the map rails up, over the card: for Space, whose rail switches to
   * the globe, which needs no tiles.
   */
  keepMapChrome?: boolean
}>()

const settingsStore = useSettingsStore()
const mapTilesMissing = useMapTilesMissing()

/** Land on the Offline Maps card itself, opened, rather than on App Settings' top. */
function openOfflineMaps(): void {
  settingsStore.openSetting('app', 'offline-maps')
}
</script>
