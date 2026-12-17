<template>
  <NoDataOverlay
    domain="space"
    title="No satellite data available."
    message="No satellite TLE data is stored in the local database. Import TLE data — or set a Data Source URL and fetch it — in settings to continue."
    @open-settings="openSettings"
  />
</template>

<script setup lang="ts">
/**
 * `NoUrlOverlay` — the card Space shows instead of its map and globe while the
 * local database holds no TLE data, since satellite positions are worked out
 * from it alone.
 *
 * Purely presentational: Space's TLE gate decides when it shows and renders it
 * in place of the section, so nothing behind it is mounted or fetching.
 */
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'

const settingsStore = useSettingsStore()

function openSettings(): void {
  settingsStore.openPanel('space')
}
</script>
