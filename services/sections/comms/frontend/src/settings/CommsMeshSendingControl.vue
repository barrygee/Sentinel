<template>
  <form class="mesh-sending" @submit.prevent="savePin">
    <p class="mesh-sending-state" role="status">{{ stateText }}</p>
    <template v-if="sending !== null">
      <BaseTextField
        v-if="sending.pinSet"
        v-model="currentPin"
        v-bind="PIN_FIELD"
        label="Current PIN"
        :error="currentPinError"
        error-alert
      />
      <BaseTextField
        v-model="newPin"
        v-bind="PIN_FIELD"
        :label="sending.pinSet ? 'New PIN' : 'Sending PIN'"
        hint="4 to 12 digits. Not your radio’s Bluetooth PIN"
        :error="newPinError"
      />
      <p v-if="saveError" class="mesh-sending-error" role="alert">{{ saveError }}</p>
      <div class="mesh-sending-actions">
        <BaseButton type="submit" variant="ghost" :disabled="isSaving">
          {{ sending.pinSet ? 'CHANGE PIN' : 'TURN ON SENDING' }}
        </BaseButton>
        <BaseButton v-if="sending.pinSet" variant="ghost" :disabled="isSaving" @click="turnOff">
          TURN OFF SENDING
        </BaseButton>
      </div>
    </template>
  </form>
</template>

<script setup lang="ts">
/**
 * Settings › COMMS › MESH › Sending — the PIN a browser gives once before it can send messages.
 * Without one, nothing can be sent. Saved at once rather than with APPLY CHANGES, because it is
 * checked against the current PIN and is never shown again.
 */
import { computed, ref, watch } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { MeshApiError } from '@sentinel/meshcore/api/meshApi'
import type { MeshSending } from '@sentinel/meshcore/api/meshTypes'
import { commsMeshApi } from '../composables/commsMesh'

const PIN_FIELD = {
  density: 'settings',
  layout: 'inline',
  inputType: 'password',
  inputmode: 'numeric',
  maxlength: '12',
  autocomplete: 'off',
} as const
const PIN_PATTERN = /^[0-9]{4,12}$/
const WRONG_PIN_STATUS = 403

const settingsStore = useSettingsStore()
const sending = ref<MeshSending | null>(null)
const hasFailed = ref(false)
const currentPin = ref('')
const newPin = ref('')
const currentPinError = ref('')
const newPinError = ref('')
const saveError = ref('')
const isSaving = ref(false)

const stateText = computed(() => {
  if (sending.value === null) return hasFailed.value ? 'Can’t be read just now.' : 'Checking…'
  return sending.value.pinSet
    ? 'Sending is on. Each browser needs the PIN once. Changing it signs out the others.'
    : 'Sending is off. Set a PIN to turn it on.'
})

async function read(): Promise<void> {
  try {
    sending.value = await commsMeshApi.getSending()
    hasFailed.value = false
  } catch {
    hasFailed.value = true
  }
}

function clearErrors(): void {
  currentPinError.value = ''
  newPinError.value = ''
  saveError.value = ''
}

async function change(wantedPin: string): Promise<void> {
  if (sending.value?.pinSet && currentPin.value === '') {
    currentPinError.value = 'Enter the current PIN'
    return
  }
  isSaving.value = true
  try {
    await commsMeshApi.saveSendingPin(currentPin.value, wantedPin)
    currentPin.value = ''
    newPin.value = ''
    await read()
  } catch (error) {
    const reason = error instanceof MeshApiError ? error.reason : null
    if (error instanceof MeshApiError && error.status === WRONG_PIN_STATUS) {
      currentPinError.value = reason ?? 'Wrong PIN.'
    } else {
      saveError.value = reason ?? 'The PIN could not be saved.'
    }
  } finally {
    isSaving.value = false
  }
}

async function savePin(): Promise<void> {
  clearErrors()
  if (!PIN_PATTERN.test(newPin.value)) {
    newPinError.value = 'Use 4 to 12 digits'
    return
  }
  await change(newPin.value)
}

async function turnOff(): Promise<void> {
  clearErrors()
  await change('')
}

watch(
  () => settingsStore.open,
  (isOpen) => {
    if (isOpen) void read()
  },
  { immediate: true },
)
</script>

<style scoped>
.mesh-sending {
  display: grid;
  gap: 12px;
}

.mesh-sending-state,
.mesh-sending-error {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  color: var(--ink);
}

.mesh-sending-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
