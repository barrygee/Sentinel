<template>
  <div class="sdr-devices-accordion mesh-companion-form">
    <BaseFormField v-bind="FIELD" wrap-control label="Connection" label-kind="group">
      <BaseSegmentedSetting
        :model-value="companion.transport"
        :options="MESH_COMPANION_TRANSPORTS"
        accessible-name="Connection"
        @update:model-value="change({ transport: $event })"
      />
    </BaseFormField>
    <template v-if="companion.transport === 'ble'">
      <BaseFormField
        v-bind="FIELD"
        wrap-control
        label="Radio"
        label-kind="group"
        :error="errors.bleAddress"
      >
        <MeshRadioPicker
          :address="companion.bleAddress"
          :name="companion.bleName"
          :scan-for-radios="scanForRadios"
          @choose="change({ bleAddress: $event.address, bleName: $event.name.slice(0, 64) })"
        />
      </BaseFormField>
      <BaseTextField
        v-if="pinEntry === 'sentinel'"
        v-bind="FIELD"
        :model-value="pin"
        label="PIN"
        input-type="password"
        inputmode="numeric"
        maxlength="6"
        autocomplete="off"
        :placeholder="pinPlaceholder"
        hint="Six digits, shown on the radio’s screen. Often 123456 on a radio without one"
        :error="errors.pin"
        @update:model-value="emit('pin', $event)"
      />
      <p v-else class="mesh-companion-note">
        The first time it connects, macOS asks for the radio’s PIN in a window of its own, on the
        computer Sentinel runs on. The PIN is on the radio’s screen.
      </p>
    </template>
    <BaseTextField
      v-else-if="companion.transport === 'serial'"
      v-bind="FIELD"
      :model-value="companion.serialDevice"
      label="Device"
      placeholder="e.g. /dev/ttyUSB0"
      maxlength="255"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      :error="errors.serialDevice"
      @update:model-value="change({ serialDevice: $event })"
    />
    <template v-else>
      <BaseTextField
        v-bind="FIELD"
        :model-value="companion.tcpHost"
        label="Host"
        placeholder="e.g. 192.168.1.30"
        maxlength="253"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        :error="errors.tcpHost"
        @update:model-value="change({ tcpHost: $event })"
      />
      <BaseTextField
        v-bind="FIELD"
        :model-value="companion.tcpPort"
        label="Port"
        input-type="number"
        min="1"
        max="65535"
        :error="errors.tcpPort"
        @update:model-value="change({ tcpPort: Number($event) })"
      />
    </template>
    <BaseFormField
      v-bind="FIELD"
      wrap-control
      label="Messages"
      label-kind="group"
      hint="Reading takes waiting messages off the radio, so your phone won’t get them too"
    >
      <BaseSegmentedSetting
        :model-value="companion.readMessages ? 'read' : 'leave'"
        :options="MESSAGE_OPTIONS"
        accessible-name="Messages"
        @update:model-value="change({ readMessages: $event === 'read' })"
      />
    </BaseFormField>
    <BaseFormField
      v-bind="FIELD"
      wrap-control
      label="Status"
      label-kind="group"
      hint="A radio talks to one app at a time. Disable it here to use it from your phone"
    >
      <BaseSegmentedSetting
        :model-value="companion.enabled ? 'on' : 'off'"
        :options="STATUS_OPTIONS"
        accessible-name="Status"
        @update:model-value="change({ enabled: $event === 'on' })"
      />
    </BaseFormField>
    <div class="sdr-devices-form-actions">
      <BaseButton type="button" variant="ghost" class="sdr-devices-btn" @click="emit('cancel')">
        CANCEL
      </BaseButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `MeshCompanionForm` — the companion radio's fields. Every change is handed up
 * at once and saved by APPLY CHANGES; CANCEL drops them.
 *
 * The PIN is write-only: a saved one is never shown, only that there is one, and
 * leaving the field blank keeps it. It belongs to the radio it was entered for.
 */
import { computed } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseFormField from '@sentinel/ui/base/BaseFormField.vue'
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import type { BluetoothPinEntry, NearbyRadio } from '@sentinel/meshcore/api/meshTypes'
import MeshRadioPicker from './MeshRadioPicker.vue'
import {
  MESH_COMPANION_TRANSPORTS,
  type MeshCompanion,
  type MeshCompanionErrors,
} from '../constants/meshCompanion'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const FIELD = { density: 'settings', layout: 'inline' } as const
const MESSAGE_OPTIONS = [
  { value: 'read', label: 'READ' },
  { value: 'leave', label: 'LEAVE' },
] as const
const STATUS_OPTIONS = [
  { value: 'on', label: 'ENABLED' },
  { value: 'off', label: 'DISABLED' },
] as const

const props = defineProps<{
  companion: MeshCompanion
  /** The radio as saved, or null for a new one. */
  saved: MeshCompanion | null
  /** The PIN typed so far. */
  pin: string
  /** Whether a PIN is saved for the radio as saved. */
  pinSet: boolean
  /** Where the PIN is typed: here, or in macOS's own window. */
  pinEntry: BluetoothPinEntry
  errors: MeshCompanionErrors
  scanForRadios: () => Promise<NearbyRadio[]>
}>()
const emit = defineEmits<{
  change: [fields: Partial<MeshCompanion>]
  pin: [pin: string]
  cancel: []
}>()

const pinPlaceholder = computed(() =>
  props.pinSet && props.saved?.bleAddress === props.companion.bleAddress
    ? 'PIN set. Leave blank to keep it'
    : 'The radio’s PIN',
)

function change(fields: Partial<MeshCompanion>): void {
  emit('change', fields)
}
</script>

<style scoped>
.mesh-companion-note {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-small);
  color: var(--ink-secondary);
}
/* As in MeshBrokerForm: the panel's caption column is too wide for a phone. */
@media (max-width: 600px) {
  .mesh-companion-form {
    --ba-form-field-label-width: 84px;
  }
}
</style>
