<template>
  <div class="sdr-devices-wrap">
    <div class="sdr-devices-list">
      <p v-if="brokers.length === 0" class="sdr-devices-empty">No MQTT brokers yet.</p>
      <MeshBrokerRow
        v-for="broker in brokers"
        :key="broker.id"
        :broker="broker"
        :saved-broker="savedBroker(broker.id)"
        :status="statusOf(broker.id)"
        :password="typedPasswords[broker.id] ?? ''"
        :errors="errors[broker.id] ?? {}"
        :open="openBrokerId === broker.id"
        :edited="isEdited(broker)"
        @toggle="openBrokerId = openBrokerId === broker.id ? null : broker.id"
        @remove="remove(broker.id)"
        @change="update(broker.id, $event)"
        @password="setPassword(broker.id, $event)"
        @cancel="revert(broker.id)"
      />
      <p v-if="removedCount > 0" class="sdr-devices-note">
        {{ removedCount }} {{ removedCount === 1 ? 'broker' : 'brokers' }} removed — APPLY TO SAVE
      </p>
    </div>
    <p v-if="saveError" class="mesh-brokers-save-error" role="alert">{{ saveError }}</p>
    <BaseButton
      v-if="brokers.length < MAX_MESH_BROKERS"
      variant="ghost"
      class="sdr-devices-add-btn"
      @click="add"
      >+ ADD AN MQTT BROKER</BaseButton
    >
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › COMMS › MESH › MQTT Brokers — the brokers MeshCore packets are
 * read from, each with its connection's state. Nothing is built in (ADR 0011):
 * the list is empty until the operator adds one. Every change waits for APPLY
 * CHANGES (`useMeshBrokerEdits`).
 */
import { computed } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useMeshStatus } from '@sentinel/meshcore/composables/useMeshStatus'
import { mqttSourceId, type MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'
import MeshBrokerRow from './MeshBrokerRow.vue'
import { commsMeshApi } from '../composables/commsMesh'
import { useMeshBrokerEdits } from '../composables/useMeshBrokerEdits'
import { MAX_MESH_BROKERS } from '../constants/meshBrokers'
import '@sentinel/shell-api/settings/styles/deviceList.css'

/** Quicker than the map's: the operator is watching for a broker to connect. */
const SETTINGS_STATUS_POLL_MS = 3_000

const emit = defineEmits<{ stage: [apply: () => Promise<void>] }>()

const settingsStore = useSettingsStore()
const { status } = useMeshStatus(
  commsMeshApi,
  computed(() => settingsStore.open),
  SETTINGS_STATUS_POLL_MS,
)

const {
  brokers,
  typedPasswords,
  openBrokerId,
  errors,
  saveError,
  removedCount,
  savedBroker,
  isEdited,
  add,
  update,
  setPassword,
  revert,
  remove,
} = useMeshBrokerEdits({
  stage: (apply) => emit('stage', apply),
  savePassword: commsMeshApi.saveBrokerPassword,
})

function statusOf(brokerId: string): MeshSourceStatus | undefined {
  return status.value?.sources.find((source) => source.id === mqttSourceId(brokerId))
}
</script>

<style scoped>
.mesh-brokers-save-error {
  margin: 0 0 12px;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  /* Full ink, not red: see MeshBrokerStatusLine. */
  color: var(--ink);
}
</style>
