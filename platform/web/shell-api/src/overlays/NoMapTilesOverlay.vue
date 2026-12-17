<template>
  <NoDataOverlay
    :domain="domain"
    title="No map tiles downloaded."
    message="The map has nothing to draw until you download map tiles. Choose an area under Settings › App Settings › Offline Maps, or press WHOLE WORLD there, to continue."
    @open-settings="openOfflineMaps"
  />
</template>

<script setup lang="ts">
/**
 * `NoMapTilesOverlay` — the card a section shows instead of its map while no
 * map tiles exist: no downloaded area and no base archive. A fresh install
 * starts this way, and without tiles the map is a plain background.
 *
 * Purely presentational: `MapTilesGate` decides when it shows, and renders it
 * in place of the section rather than over it. The card goes away by itself
 * when a download finishes, because the offline-maps store refreshes its
 * status then.
 */
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

defineProps<{
  /** The section the card stands in for, shown as its heading (e.g. `air`). */
  domain: string
}>()

const settingsStore = useSettingsStore()

/** Land on the Offline Maps card itself, opened, rather than on App Settings' top. */
function openOfflineMaps(): void {
  settingsStore.openSetting('app', 'offline-maps')
}
</script>
