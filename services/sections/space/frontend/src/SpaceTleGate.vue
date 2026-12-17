<template>
  <SectionCheckingCover v-if="spaceStore.tleDataState === 'checking'" />
  <NoUrlOverlay v-else-if="spaceStore.tleDataState === 'empty'" />
  <slot v-else />
</template>

<script setup lang="ts">
/**
 * `SpaceTleGate` — wraps Space's map, globe and panels, and shows them only
 * once the TLE database is known to hold satellites. Until the answer arrives
 * it shows a plain canvas; with no data it shows the "no satellite data" card
 * *instead of* the section, so nothing behind it is mounted or asking the
 * backend for positions and passes that can't exist.
 *
 * It asks again each time Space opens (returning from Settings remounts the
 * section) and whenever an import, fetch or clear announces
 * `tle:refreshStatus`.
 */
import { onMounted } from 'vue'
import SectionCheckingCover from '@sentinel/ui/overlays/SectionCheckingCover.vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import NoUrlOverlay from '@sentinel/shell-api/overlays/NoUrlOverlay.vue'
import { useSpaceStore } from './stores/space'

const spaceStore = useSpaceStore()

onMounted(() => void spaceStore.refreshTleDataState())
useDocumentEvent('tle:refreshStatus', () => void spaceStore.refreshTleDataState())
</script>
