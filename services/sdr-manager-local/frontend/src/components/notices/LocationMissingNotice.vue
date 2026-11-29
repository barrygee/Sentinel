<template>
  <BaseWarningNotice
    v-if="store.locationMissing"
    message="This Sentinel’s location is not set, so other Sentinels using these SDRs can’t show where they are."
  >
    <template #action>
      <BaseButton type="button" variant="ghost" class="sdr-devices-btn" @click="openLocation">
        SET LOCATION
      </BaseButton>
    </template>
  </BaseWarningNotice>
</template>

<script setup lang="ts">
/**
 * `LocationMissingNotice` — shown while Sentinel's own Location setting is
 * blank. SDR Manager has no position of its own (ADR 0007): it publishes
 * Sentinel's, so the fix is that setting: on App Settings in the full app,
 * further down this same page in SDR Manager-only mode.
 */
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseWarningNotice from '@sentinel/ui/base/BaseWarningNotice.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { revealSettingsField } from '@sentinel/shell-api/settings/revealSettingsField'
import { useLocalSdrStore } from '../../stores/localSdrStore'
import { isLocationOnSamePage } from '../../utils/settingsPlacement'

// Core's Location card's first field (frontend/vue's LocationControl).
const LOCATION_FIELD_SELECTOR = '.settings-location-fields input'

const store = useLocalSdrStore()
const settingsStore = useSettingsStore()

async function openLocation(): Promise<void> {
  if (isLocationOnSamePage()) {
    const field = document.querySelector<HTMLInputElement>(LOCATION_FIELD_SELECTOR)
    if (!field) return
    // Its NAME & LOCATION group starts folded; focusing then scrolls it into view.
    await revealSettingsField(field)
    field.focus()
    return
  }
  settingsStore.openPanel('app')
}
</script>
