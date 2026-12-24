<template>
  <LabelFieldsTable
    :columns="COLUMNS"
    :rows="LAYER_ROWS"
    :is-checked="isLayerOn"
    :is-disabled="isLayerLocked"
    :show-header="false"
    control="switch"
    field-header="Layer"
    @toggle="(_columnKey, rowKey) => toggleLayer(rowKey as MapLayerKey)"
  />
</template>

<script setup lang="ts">
/**
 * Settings > Map Layers — every map overlay as an on/off switch, in one table.
 *
 * The map rails keep the handful of overlays an operator flips mid-task (range
 * rings, A2A refuelling, AWACS); the rest are set here and left alone. Both
 * surfaces are views of the same persisted state, so a rail toggle shows up in
 * this table and a switch here moves the layer on the map — there is one value,
 * not two that have to be kept in step.
 *
 * Every row is an Air overlay. Location names is a shared base-map layer, so
 * its one switch is in App Settings › Map.
 *
 * A flip takes effect (and is saved) at once, but it also stages a re-save for
 * APPLY CHANGES, as the Sea and Comms tables do — otherwise APPLY finds nothing
 * pending and reports "NO CHANGES" straight after the operator changed a layer.
 */
import { useAirStore, type OverlayStates } from '../stores/air'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import LabelFieldsTable, { type LabelFieldRow } from '@sentinel/ui/base/LabelFieldsTable.vue'

/** An Air overlay flag. */
type MapLayerKey = keyof OverlayStates

// One unlabelled column: every row is a plain on/off, so a heading would say
// nothing the switch does not.
const COLUMNS = [{ key: 'on', label: 'Show' }]

const LAYER_ROWS: LabelFieldRow[] = [
  { key: 'rangeRings', label: 'Range rings' },
  { key: 'aara', label: 'A2A refuelling' },
  { key: 'awacs', label: 'AWACS' },
  { key: 'groundVehicles', label: 'Ground vehicles' },
  { key: 'towers', label: 'Towers' },
  { key: 'airports', label: 'Airports' },
  { key: 'militaryBases', label: 'Military bases' },
  { key: 'altitudeColouring', label: 'Altitude colouring' },
  { key: 'altitudeKey', label: 'Altitude key' },
]

const airStore = useAirStore()
const themeStore = useThemeStore()

/** The altitude rows mean nothing on the red-only NIGHT map, which turns them off. */
const NIGHT_LOCKED_LAYERS: ReadonlySet<string> = new Set(['altitudeColouring', 'altitudeKey'])

function isLayerLocked(_columnKey: string, layer: string): boolean {
  return themeStore.mapTheme === 'night' && NIGHT_LOCKED_LAYERS.has(layer)
}
const emit = defineEmits<{ stage: [fn: () => Promise<void>] }>()

function isLayerOn(_columnKey: string, layer: string): boolean {
  const key = layer as MapLayerKey
  if (isLayerLocked(_columnKey, layer)) return false
  return airStore.overlayStates[key]
}

/**
 * Re-adopt the layers from the config database after the app-config JSON is
 * uploaded, so an edit made in the JSON editor moves these switches (and the
 * maps) without waiting for the post-apply reload.
 */
async function hydrateLayersFromDb(): Promise<void> {
  const airSettings = await settingsApi.getNamespace('air')
  airStore.hydrateMapLayers(airSettings?.mapLayers)
}
useDocumentEvent('sentinel:config-uploaded', () => void hydrateLayersFromDb())

function toggleLayer(layer: MapLayerKey): void {
  airStore.setOverlay(layer, !airStore.overlayStates[layer])
  // One staged entry covers every flip, so any number of them is a single
  // idempotent write of the current state on APPLY.
  emit('stage', () => airStore.persistMapLayers())
}
</script>
