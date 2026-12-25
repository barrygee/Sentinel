<template>
  <div class="sdr-device-item" :class="{ 'sdr-device-item--open': open }">
    <div class="sdr-device-row">
      <span class="mesh-broker-summary">
        <span class="sdr-device-info sdr-device-info--named">
          <span aria-hidden="true"><SdrSourceStatusDot :connected="connected" /></span>{{ name
          }}<span v-if="broker.label && broker.host" class="sdr-device-meta">{{ address }}</span>
        </span>
        <span v-if="edited" class="mesh-broker-staged">
          {{ isNew ? 'NEW' : 'EDITED' }} — APPLY TO SAVE
        </span>
        <MeshBrokerStatusLine v-else-if="status" :status="status" />
      </span>
      <template v-if="!confirming">
        <BaseIconAction
          class="sdr-device-btn"
          variant="row"
          :active="open"
          title="Edit"
          :accessible-name="`Edit ${name}`"
          :aria-expanded="open"
          @click="emit('toggle')"
        >
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
            <path
              d="M9.5 1.5L11.5 3.5L4.5 10.5H2.5V8.5L9.5 1.5Z"
              stroke="currentColor"
              stroke-width="1.3"
              stroke-linejoin="round"
            />
          </svg>
        </BaseIconAction>
        <BaseIconAction
          class="sdr-device-btn"
          variant="row"
          danger
          title="Remove"
          :accessible-name="`Remove ${name}`"
          @click="confirming = true"
        >
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
            <path
              d="M2.5 2.5L10.5 10.5M10.5 2.5L2.5 10.5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </BaseIconAction>
      </template>
      <BaseInlineConfirm
        v-else
        label="REMOVE?"
        @confirm="emit('remove')"
        @cancel="confirming = false"
      />
    </div>
    <MeshBrokerForm
      v-if="open"
      :broker="broker"
      :saved-broker="savedBroker"
      :password="password"
      :password-set="status?.passwordSet ?? false"
      :errors="errors"
      @change="emit('change', $event)"
      @password="emit('password', $event)"
      @cancel="emit('cancel')"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * `MeshBrokerRow` — one MQTT broker in Settings › COMMS › MESH: its name,
 * address and connection, edit and remove, and its form while open.
 */
import { computed, ref } from 'vue'
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'
import BaseInlineConfirm from '@sentinel/ui/base/BaseInlineConfirm.vue'
import SdrSourceStatusDot from '@sentinel/ui/sdr/SdrSourceStatusDot.vue'
import type { MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'
import MeshBrokerForm from './MeshBrokerForm.vue'
import MeshBrokerStatusLine from './MeshBrokerStatusLine.vue'
import type { MeshBroker, MeshBrokerErrors } from '../constants/meshBrokers'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const props = defineProps<{
  broker: MeshBroker
  savedBroker: MeshBroker | undefined
  /** The saved broker's connection, or undefined before the first read. */
  status: MeshSourceStatus | undefined
  password: string
  errors: MeshBrokerErrors
  open: boolean
  /** Whether it has changes waiting for APPLY CHANGES. */
  edited: boolean
}>()
const emit = defineEmits<{
  toggle: []
  remove: []
  change: [fields: Partial<MeshBroker>]
  password: [password: string]
  cancel: []
}>()

const confirming = ref(false)
const isNew = computed(() => props.savedBroker === undefined)
const address = computed(() => `${props.broker.host}:${props.broker.port}`)
const name = computed(
  () => props.broker.label || (props.broker.host ? address.value : 'New broker'),
)

/** The dot: green connected, red failing, grey while off, connecting or unknown. */
const connected = computed(() => {
  if (props.status?.state === 'live') return true
  return props.status?.state === 'reconnecting' ? false : null
})
</script>

<style scoped>
.mesh-broker-summary {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
/* Its flex-grow is for a row; in this column it would take up spare height. */
.mesh-broker-summary > .sdr-device-info {
  flex: none;
}
.mesh-broker-staged {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-small);
  letter-spacing: 0.02em;
  color: var(--ink-secondary);
}
</style>
