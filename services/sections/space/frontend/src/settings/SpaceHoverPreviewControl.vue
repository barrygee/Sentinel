<template>
  <div class="settings-source-override-wrap">
    <div
      class="settings-source-override-group"
      role="radiogroup"
      aria-label="Hover preview behaviour"
    >
      <BasePillToggle
        v-for="(opt, optionIndex) in OPTIONS"
        :key="opt.value"
        class="settings-source-override-btn"
        role="radio"
        :aria-checked="current === opt.value"
        :tabindex="hoverPreviewKeyboard.radioTabindex(optionIndex)"
        :active="current === opt.value"
        active-class="is-active"
        @click="select(opt.value)"
        @keydown="hoverPreviewKeyboard.onRadioKeydown($event, optionIndex)"
      >
        {{ opt.label }}
      </BasePillToggle>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import BasePillToggle from '@sentinel/ui/base/BasePillToggle.vue'
import { useRadioGroupKeyboard } from '@sentinel/ui/composables/useRadioGroupKeyboard'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import '@sentinel/shell-api/settings/styles/sourceOverride.css'
import '@sentinel/ui/base/segmentedControl.css'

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
  if (current.value === val) return
  current.value = val
  emit('stage', () => {
    try {
      localStorage.setItem(LS_KEY, current.value)
    } catch {}
    // Returned, so APPLY waits for the save before it re-reads every setting.
    return settingsApi.put('space', 'filterHoverPreview', current.value)
  })
}

// Radio-group keyboard model for the preview pills; arrow keys run the same
// select() path (stage + persist) as a click.
const hoverPreviewKeyboard = useRadioGroupKeyboard({
  optionCount: () => OPTIONS.length,
  selectedIndex: () => OPTIONS.findIndex((option) => option.value === current.value),
  select: (optionIndex) => select(OPTIONS[optionIndex]!.value),
})
</script>
