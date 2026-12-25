<template>
  <MeshSourceRow
    :name="name"
    :detail="broker.label && broker.host ? address : ''"
    :status="status"
    :open="open"
    :is-new="savedBroker === undefined"
    :edited="edited"
    @toggle="emit('toggle')"
    @remove="emit('remove')"
  >
    <MeshBrokerForm
      :broker="broker"
      :saved-broker="savedBroker"
      :password="password"
      :password-set="status?.passwordSet ?? false"
      :errors="errors"
      @change="emit('change', $event)"
      @password="emit('password', $event)"
      @cancel="emit('cancel')"
    />
  </MeshSourceRow>
</template>

<script setup lang="ts">
/** `MeshBrokerRow` — one MQTT broker in Settings › COMMS › MESH, with its form while open. */
import { computed } from 'vue'
import type { MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'
import MeshBrokerForm from './MeshBrokerForm.vue'
import MeshSourceRow from './MeshSourceRow.vue'
import type { MeshBroker, MeshBrokerErrors } from '../constants/meshBrokers'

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

const address = computed(() => `${props.broker.host}:${props.broker.port}`)
const name = computed(
  () => props.broker.label || (props.broker.host ? address.value : 'New broker'),
)
</script>
