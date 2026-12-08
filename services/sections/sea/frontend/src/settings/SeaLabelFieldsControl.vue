<template>
  <LabelFieldsTable :columns="COLUMNS" :rows="ROWS" :is-checked="isChecked" @toggle="onToggle" />
</template>

<script setup lang="ts">
/**
 * Settings control for which data fields appear on vessel map labels.
 *
 * The Sea counterpart of AprsLabelFieldsControl: one shared table, a single
 * column. The map picks changes up by watching the store, so no event bridge.
 *
 * The fields and the Map Layers "Vessel labels" switch describe one thing —
 * whether a label is drawn — so they are kept consistent here: unticking the
 * last field switches the labels layer off, and ticking a field while the
 * layer is off switches it back on. Either way the layer change is saved
 * with the fields on APPLY, as `sea.defaultLayers`.
 */
import { ref, onMounted } from 'vue'
import LabelFieldsTable, {
  type LabelFieldColumn,
  type LabelFieldRow,
} from '@sentinel/ui/base/LabelFieldsTable.vue'
import { useSeaStore, type SeaLabelFieldMap } from '../stores/sea'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'

const seaStore = useSeaStore()
const emit = defineEmits<{ stage: [fn: () => void] }>()

const fields = ref<SeaLabelFieldMap>({ ...seaStore.labelFields })

const COLUMNS: LabelFieldColumn[] = [{ key: 'show', label: 'Show' }]

const ROWS: LabelFieldRow[] = [
  { key: 'name', abbr: 'NAME', label: 'Vessel name' },
  { key: 'type', abbr: 'TYPE', label: 'Vessel type' },
  { key: 'mmsi', abbr: 'MMSI', label: 'MMSI' },
  { key: 'flag', abbr: 'FLAG', label: 'Country flag (from MMSI)' },
  { key: 'destination', abbr: 'DEST', label: 'Destination' },
  { key: 'speed', abbr: 'SPD', label: 'Speed' },
  { key: 'course', abbr: 'CRS', label: 'Course' },
]

// Adopt the backend's stored choice on open, so the panel reflects what other
// devices set rather than this browser's last local edit.
/**
 * Load the stored value — on open, and again on `sentinel:config-uploaded`, so
 * an edit to the config file (or another device's APPLY) shows here.
 */
async function syncFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('sea')
  const remote = data?.labelDataPoints as Partial<SeaLabelFieldMap> | undefined
  if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
    fields.value = { ...seaStore.labelFields, ...remote }
    seaStore.setLabelFields({ ...fields.value })
  }
}
onMounted(syncFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())

function isChecked(_column: string, key: string): boolean {
  return fields.value[key as keyof SeaLabelFieldMap]
}

function onToggle(_column: string, key: string): void {
  const field = key as keyof SeaLabelFieldMap
  fields.value = { ...fields.value, [field]: !fields.value[field] }
  seaStore.setLabelFields({ ...fields.value })
  const anyFieldShown = Object.values(fields.value).some(Boolean)
  const layerChanged = anyFieldShown !== seaStore.overlayStates.vesselLabels
  if (layerChanged) seaStore.setOverlay('vesselLabels', anyFieldShown)
  // Both saves are returned, so APPLY waits for them before it re-reads every
  // setting. One staged writer per setting, so the layer flip rides along here.
  emit('stage', () =>
    Promise.all([
      settingsApi.put('sea', 'labelDataPoints', { ...fields.value }),
      layerChanged
        ? settingsApi.put('sea', 'defaultLayers', seaStore.currentDefaultLayers())
        : undefined,
    ]),
  )
}
</script>
