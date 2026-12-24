<script setup lang="ts">
/**
 * Settings-panel control for the APRS station retention window (minutes) — how
 * long a heard station stays plotted on the Comms map after its last signal
 * before it is dropped. The backend enforces this (aprs_store reads the
 * `comms`/`aprsRetentionMinutes` setting); this control only reads/edits it.
 *
 * A thin wrapper around BaseNumberSetting supplying the comms-store bindings.
 */
import { useCommsStore } from '../stores/comms'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseNumberSetting from '@sentinel/shell-api/settings/BaseNumberSetting.vue'

const commsStore = useCommsStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads the flat `comms.aprsRetentionMinutes` field and mirrors a valid value into the store. */
async function hydrateRetentionFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('comms')
  const raw = data?.aprsRetentionMinutes
  const minutes = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isFinite(minutes) && minutes > 0 && minutes !== commsStore.aprsRetentionMinutes) {
    commsStore.setAprsRetentionMinutes(minutes)
  }
}

/** Persist the edited value on APPLY. */
function buildStagedWriter(value: number): () => Promise<unknown> {
  return () => settingsApi.put('comms', 'aprsRetentionMinutes', value)
}
</script>

<template>
  <BaseNumberSetting
    accessible-name="APRS station retention in minutes"
    unit="minutes"
    :min-value="1"
    namespace="comms"
    setting-key="aprsRetentionMinutes"
    :hydrate-from-db="hydrateRetentionFromDb"
    :read-from-store="() => commsStore.aprsRetentionMinutes"
    :mirror-to-store="commsStore.setAprsRetentionMinutes"
    :build-staged-writer="buildStagedWriter"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
