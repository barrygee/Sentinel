<template>
  <div class="sdr-devices-accordion mesh-broker-form">
    <BaseTextField
      ref="hostField"
      v-bind="FIELD"
      :model-value="broker.host"
      label="Host"
      placeholder="e.g. 192.168.1.20 or mqtt.example.org"
      maxlength="253"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      :error="errors.host"
      @update:model-value="change({ host: $event })"
    />
    <BaseTextField
      v-bind="FIELD"
      :model-value="broker.label"
      label="Label"
      placeholder="Optional, e.g. Shed observer"
      maxlength="64"
      autocomplete="off"
      @update:model-value="change({ label: $event })"
    />
    <BaseFormField v-bind="FIELD" wrap-control label="Connection" label-kind="group">
      <BaseSegmentedSetting
        :model-value="broker.transport"
        :options="MESH_BROKER_TRANSPORTS"
        accessible-name="Connection"
        @update:model-value="changeTransport"
      />
    </BaseFormField>
    <BaseTextField
      v-bind="FIELD"
      :model-value="broker.port"
      label="Port"
      input-type="number"
      min="1"
      max="65535"
      :error="errors.port"
      @update:model-value="change({ port: Number($event) })"
    />
    <BaseTextField
      v-if="broker.transport === 'wss'"
      v-bind="FIELD"
      :model-value="broker.websocketPath"
      label="Path"
      :placeholder="DEFAULT_WEBSOCKET_PATH"
      maxlength="255"
      autocomplete="off"
      spellcheck="false"
      :error="errors.websocketPath"
      @update:model-value="change({ websocketPath: $event })"
    />
    <BaseTextField
      v-bind="FIELD"
      :model-value="broker.username"
      label="Username"
      placeholder="Optional"
      maxlength="255"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      @update:model-value="change({ username: $event })"
    />
    <BaseTextField
      v-bind="FIELD"
      :model-value="password"
      label="Password"
      input-type="password"
      maxlength="255"
      autocomplete="new-password"
      :placeholder="passwordPlaceholder"
      :disabled="!hasUsername"
      :hint="passwordHint"
      @update:model-value="emit('password', $event)"
    />
    <BaseTextField
      v-bind="FIELD"
      :model-value="broker.topic"
      label="Topic"
      :placeholder="DEFAULT_MESH_TOPIC"
      maxlength="255"
      autocomplete="off"
      spellcheck="false"
      :error="errors.topic"
      @update:model-value="change({ topic: $event })"
    />
    <BaseFormField v-bind="FIELD" wrap-control label="Status" label-kind="group">
      <BaseSegmentedSetting
        :model-value="broker.enabled ? 'on' : 'off'"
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
 * `MeshBrokerForm` — one MQTT broker's fields. Every change is handed up at
 * once and saved by APPLY CHANGES; CANCEL drops this broker's changes.
 *
 * The password is write-only: a saved one is never shown, only that there is
 * one, and leaving the field blank keeps it. It belongs to the broker's
 * address, so changing that asks for it again.
 */
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseFormField from '@sentinel/ui/base/BaseFormField.vue'
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import {
  DEFAULT_MESH_BROKER_PORTS,
  DEFAULT_MESH_TOPIC,
  DEFAULT_WEBSOCKET_PATH,
  MESH_BROKER_TRANSPORTS,
  meshBrokerAddress,
  type MeshBroker,
  type MeshBrokerErrors,
  type MeshBrokerTransport,
} from '../constants/meshBrokers'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const FIELD = { density: 'settings', layout: 'inline' } as const
const STATUS_OPTIONS = [
  { value: 'on', label: 'ENABLED' },
  { value: 'off', label: 'DISABLED' },
] as const

const props = defineProps<{
  broker: MeshBroker
  /** The broker as saved, or undefined for a new one. */
  savedBroker: MeshBroker | undefined
  /** The password typed so far. */
  password: string
  /** Whether a password is saved for the broker as saved. */
  passwordSet: boolean
  errors: MeshBrokerErrors
}>()
const emit = defineEmits<{
  change: [fields: Partial<MeshBroker>]
  password: [password: string]
  cancel: []
}>()

const hostField = ref<{ focus: () => void } | null>(null)
onMounted(() => hostField.value?.focus())

const hasUsername = computed(() => props.broker.username.trim() !== '')

const passwordPlaceholder = computed(() => {
  if (!hasUsername.value) return 'Needs a username'
  if (!props.passwordSet || !props.savedBroker) return 'Optional'
  return meshBrokerAddress(props.broker) === meshBrokerAddress(props.savedBroker)
    ? 'Password set. Leave blank to keep it'
    : 'Address changed. Enter the password again'
})

const passwordHint = computed(() =>
  hasUsername.value && props.broker.transport === 'tcp'
    ? 'TCP isn’t encrypted, so the password can be read on the network. Use TLS or WSS outside your own.'
    : '',
)

function change(fields: Partial<MeshBroker>): void {
  emit('change', fields)
}

/** Moves to the new transport's usual port, unless the operator chose their own. */
function changeTransport(transport: MeshBrokerTransport): void {
  const usesUsualPort = props.broker.port === DEFAULT_MESH_BROKER_PORTS[props.broker.transport]
  change({
    transport,
    port: usesUsualPort ? DEFAULT_MESH_BROKER_PORTS[transport] : props.broker.port,
  })
}
</script>

<style scoped>
/* The panel's 170px caption column would leave a phone's inputs too narrow to
   read an address in. */
@media (max-width: 600px) {
  .mesh-broker-form {
    --ba-form-field-label-width: 84px;
  }
}
</style>
