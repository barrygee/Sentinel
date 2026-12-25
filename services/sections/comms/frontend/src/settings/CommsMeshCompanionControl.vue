<template>
  <div class="sdr-devices-wrap">
    <div class="sdr-devices-list">
      <MeshSourceRow
        v-if="companion"
        :name="meshCompanionPlace(companion) || 'New radio'"
        :status="companionStatus"
        :open="open"
        :is-new="saved === null"
        :edited="hasEdits"
        @toggle="open = !open"
        @remove="remove"
      >
        <MeshCompanionForm
          :companion="companion"
          :saved="saved"
          :pin="typedPin"
          :pin-set="companionStatus?.passwordSet ?? false"
          :pin-entry="status?.bluetoothPinEntry ?? 'sentinel'"
          :errors="errors"
          :scan-for-radios="commsMeshApi.scanForRadios"
          @change="update"
          @pin="setPin"
          @cancel="revert"
        />
      </MeshSourceRow>
      <p v-else-if="saved" class="sdr-devices-note">Radio removed — APPLY TO SAVE</p>
      <p v-else class="sdr-devices-empty">No companion radio yet.</p>
    </div>
    <p v-if="saveError" class="mesh-companion-save-error" role="alert">{{ saveError }}</p>
    <BaseButton v-if="!companion" variant="ghost" class="sdr-devices-add-btn" @click="add"
      >+ ADD A COMPANION RADIO</BaseButton
    >
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › COMMS › MESH › Companion Radio — the operator's own MeshCore radio,
 * over Bluetooth, USB or the network, with its connection's state. There is at
 * most one. Every change waits for APPLY CHANGES (`useMeshCompanionEdits`).
 */
import { computed } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useMeshStatus } from '@sentinel/meshcore/composables/useMeshStatus'
import { COMPANION_SOURCE_ID } from '@sentinel/meshcore/api/meshTypes'
import MeshCompanionForm from './MeshCompanionForm.vue'
import MeshSourceRow from './MeshSourceRow.vue'
import { commsMeshApi } from '../composables/commsMesh'
import { useMeshCompanionEdits } from '../composables/useMeshCompanionEdits'
import { meshCompanionPlace } from '../constants/meshCompanion'
import { MESH_SETTINGS_STATUS_POLL_MS } from '../constants/meshSettings'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const emit = defineEmits<{ stage: [apply: () => Promise<void>] }>()

const settingsStore = useSettingsStore()
const { status } = useMeshStatus(
  commsMeshApi,
  computed(() => settingsStore.open),
  MESH_SETTINGS_STATUS_POLL_MS,
)
const companionStatus = computed(() =>
  status.value?.sources.find((source) => source.id === COMPANION_SOURCE_ID),
)

const {
  companion,
  saved,
  typedPin,
  open,
  errors,
  saveError,
  hasEdits,
  add,
  update,
  setPin,
  revert,
  remove,
} = useMeshCompanionEdits({
  stage: (apply) => emit('stage', apply),
  savePin: commsMeshApi.saveRadioPin,
})
</script>

<style scoped>
.mesh-companion-save-error {
  margin: 0 0 12px;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  /* Full ink, not red: see MeshSourceStatusLine. */
  color: var(--ink);
}
</style>
