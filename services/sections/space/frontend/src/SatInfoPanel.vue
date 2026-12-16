<template>
  <!-- Sat info panel — hidden by CSS (superseded by inline accordions in filter/passes).
       Kept for iss-position-update broadcast compatibility. -->
  <div id="sat-info-panel" style="display: none" />
</template>

<script setup lang="ts">
import type { SatelliteControl } from './controls/satellite/SatelliteControl'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'

defineProps<{ satelliteControl: SatelliteControl | null }>()

function onIssPositionUpdate(e: Event): void {
  const detail = (
    e as CustomEvent<{
      noradId: string
      alt_km: number
      velocity_kms: number
      track_deg: number
      lat: number
      lon: number
    }>
  ).detail
  const { noradId, ...position } = detail
  document.dispatchEvent(new CustomEvent('sat-position-update', { detail: { noradId, position } }))
}

useDocumentEvent('iss-position-update', onIssPositionUpdate)
</script>
