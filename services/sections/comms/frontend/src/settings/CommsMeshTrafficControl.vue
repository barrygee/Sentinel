<script setup lang="ts">
/** Settings-panel control for whether COMMS › MESH shows only live traffic, or what was kept too. */
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import { useStagedSetting } from '@sentinel/shell-api/settings/useStagedSetting'
import { useCommsStore, type MeshTraffic } from '../stores/comms'

const OPTIONS: Array<{ value: MeshTraffic; label: string }> = [
  { value: 'live', label: 'LIVE ONLY' },
  { value: 'retained', label: 'RETAINED' },
]

const commsStore = useCommsStore()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const { value, applyChange } = useStagedSetting<MeshTraffic>({
  namespace: 'comms',
  key: 'meshTraffic',
  hydrateFromDb: commsStore.hydrateDefaultLayers,
  readFromStore: () => commsStore.meshTraffic,
  mirrorToStore: commsStore.setMeshTraffic,
  // The map changes when the choice is saved, not while it is being made.
  deferMirror: true,
  stageWrite: (stagedWriter) => emit('stage', stagedWriter),
})
</script>

<template>
  <BaseSegmentedSetting
    :model-value="value"
    :options="OPTIONS"
    accessible-name="Mesh traffic shown"
    @update:model-value="applyChange"
  />
</template>
