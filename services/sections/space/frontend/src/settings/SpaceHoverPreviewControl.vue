<template>
  <BaseSegmentedSetting
    :model-value="current"
    :options="OPTIONS"
    accessible-name="Hover preview behaviour"
    @update:model-value="select"
  />
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const LS_KEY = 'sentinel_space_filterHoverPreview'
const OPTIONS: Array<{ value: 'stay' | 'fly'; label: string }> = [
  { value: 'stay', label: 'STAY IN PLACE' },
  { value: 'fly', label: 'FLY TO SATELLITE' },
]

const current = ref<'stay' | 'fly'>('stay')

try {
  const saved = localStorage.getItem(LS_KEY) as 'stay' | 'fly' | null
  if (saved === 'fly' || saved === 'stay') current.value = saved
} catch {}

/**
 * Load the stored value — on open, and again on `sentinel:config-uploaded`, so
 * an edit to the config file (or another device's APPLY) shows here.
 */
async function syncFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('space')
  if (data?.filterHoverPreview === 'fly' || data?.filterHoverPreview === 'stay') {
    current.value = data.filterHoverPreview as 'stay' | 'fly'
    try {
      localStorage.setItem(LS_KEY, current.value)
    } catch {}
  }
}
onMounted(syncFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())

function select(val: 'stay' | 'fly'): void {
  current.value = val
  emit('stage', () => {
    try {
      localStorage.setItem(LS_KEY, current.value)
    } catch {}
    // Returned, so APPLY waits for the save before it re-reads every setting.
    return settingsApi.put('space', 'filterHoverPreview', current.value)
  })
}
</script>
