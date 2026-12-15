<template>
  <NoDataOverlay
    v-if="!hasSatelliteData"
    domain="space"
    title="No satellite data available."
    message="No satellite TLE data is stored in the local database. Import TLE data — or set a Data Source URL and fetch it — in settings to continue."
    @open-settings="openSettings"
  />
</template>

<script setup lang="ts">
/**
 * `NoUrlOverlay` — the card that covers Space while the local database holds
 * no TLE data, since satellite positions are worked out from it alone.
 *
 * Only Space mounts it: Air, Sea and Land read the operator's own radio, and
 * their own notices say when it is missing. While the card is up the section
 * has no usable content, so `NoDataOverlay` hides the surrounding map chrome.
 */
import { onMounted, ref } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'

const settingsStore = useSettingsStore()

/** True until the backend says otherwise, so a failed check never blocks the map. */
const hasSatelliteData = ref(true)

/** Ask the backend how many satellites the TLE database holds. */
async function checkSatelliteData(): Promise<void> {
  try {
    const response = await fetch('/api/space/tle/status')
    if (!response.ok) {
      hasSatelliteData.value = true
      return
    }
    const status = (await response.json()) as { total?: number }
    hasSatelliteData.value = (status.total ?? 0) > 0
  } catch {
    // Backend unreachable — don't block the section on a transient failure.
    hasSatelliteData.value = true
  }
}

function openSettings(): void {
  settingsStore.openPanel('space')
}

onMounted(checkSatelliteData)
// TLEs may have been imported or fetched while Settings was open.
useDocumentEvent('settings-panel-closed', () => void checkSatelliteData())
</script>
