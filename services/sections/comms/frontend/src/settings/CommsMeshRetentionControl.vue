<script setup lang="ts">
/**
 * Settings-panel control for how long mesh traffic is kept (minutes): the packets, the links
 * they show and the messages. The backend enforces it; this control only reads/edits
 * `comms.meshRetentionMinutes`.
 */
import { useCommsStore } from '../stores/comms'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseNumberSetting from '@sentinel/shell-api/settings/BaseNumberSetting.vue'

/** A week, the longest the backend takes. */
const MAX_RETENTION_MINUTES = 7 * 24 * 60

const commsStore = useCommsStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads the flat `comms.meshRetentionMinutes` field and mirrors a valid value into the store. */
async function hydrateRetentionFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('comms')
  const raw = data?.meshRetentionMinutes
  const minutes = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isFinite(minutes) && minutes > 0 && minutes !== commsStore.meshRetentionMinutes) {
    commsStore.setMeshRetentionMinutes(minutes)
  }
}

/** Persist the edited value on APPLY. */
function buildStagedWriter(value: number): () => Promise<unknown> {
  return () => settingsApi.put('comms', 'meshRetentionMinutes', value)
}
</script>

<template>
  <BaseNumberSetting
    accessible-name="Mesh history in minutes"
    unit="minutes"
    :min-value="1"
    :max-value="MAX_RETENTION_MINUTES"
    namespace="comms"
    setting-key="meshRetentionMinutes"
    :hydrate-from-db="hydrateRetentionFromDb"
    :read-from-store="() => commsStore.meshRetentionMinutes"
    :mirror-to-store="commsStore.setMeshRetentionMinutes"
    :build-staged-writer="buildStagedWriter"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
