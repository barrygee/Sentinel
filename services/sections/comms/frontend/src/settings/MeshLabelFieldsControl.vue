<template>
  <LabelFieldsTable :columns="COLUMNS" :rows="ROWS" :is-checked="isShown" @toggle="toggle" />
</template>

<script setup lang="ts">
/**
 * Which fields a mesh node's map label shows: COMMS's counterpart of the aircraft
 * and vessel label fields. The map follows at once; APPLY CHANGES saves the choice.
 */
import LabelFieldsTable, {
  type LabelFieldColumn,
  type LabelFieldRow,
} from '@sentinel/ui/base/LabelFieldsTable.vue'
import type { MeshLabelFields } from '@sentinel/meshcore/map/meshLabel'
import { useStagedSetting } from '@sentinel/shell-api/settings/useStagedSetting'
import { useCommsStore } from '../stores/comms'

const COLUMNS: LabelFieldColumn[] = [{ key: 'show', label: 'Show' }]

const ROWS: (LabelFieldRow & { key: keyof MeshLabelFields })[] = [
  { key: 'symbol', abbr: 'SYM', label: 'Node symbol' },
  { key: 'name', abbr: 'NAME', label: 'Name' },
  { key: 'role', abbr: 'ROLE', label: 'Role' },
  { key: 'heard', abbr: 'HEARD', label: 'Last heard' },
  { key: 'key', abbr: 'KEY', label: 'Start of public key' },
  { key: 'position', abbr: 'POS', label: 'Position' },
]

const commsStore = useCommsStore()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const { value: fields, applyChange } = useStagedSetting<MeshLabelFields>({
  namespace: 'comms',
  key: 'meshLabelFields',
  hydrateFromDb: commsStore.hydrateDefaultLayers,
  readFromStore: () => commsStore.meshLabelFields,
  mirrorToStore: commsStore.setMeshLabelFields,
  stageWrite: (stagedWriter) => emit('stage', stagedWriter),
})

function isShown(_column: string, key: string): boolean {
  return fields.value[key as keyof MeshLabelFields]
}

function toggle(_column: string, key: string): void {
  applyChange({ ...fields.value, [key]: !isShown(_column, key) })
}
</script>
