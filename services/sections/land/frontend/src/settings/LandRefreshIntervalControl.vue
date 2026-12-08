<script setup lang="ts">
/**
 * Settings › LAND › Refresh Interval — seconds between the Land map's
 * APRS updates while online (`land.refreshIntervalSec`), the Land twin
 * of AIR's control of the same name. Unlike AIR's, it costs no upstream calls:
 * the APRS-IS feed is a stream the backend keeps open whatever this says, so
 * this only paces how often the map shows what it has heard.
 *
 * A thin wrapper around BaseNumberSetting; a value outside 5–60 s (the
 * backend's bounds) fails on APPLY rather than being stored.
 */
import { useLandStore } from '../stores/land'
import {
  REFRESH_INTERVAL_MAX_S,
  REFRESH_INTERVAL_MIN_S,
  refreshIntervalInForce,
} from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseNumberSetting from '@sentinel/shell-api/settings/BaseNumberSetting.vue'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Mirrors the stored interval into the store, clamped to the bounds in force. */
async function hydrateIntervalFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const seconds = refreshIntervalInForce(data?.refreshIntervalSec)
  if (seconds !== null) landStore.setRefreshIntervalSec(seconds)
}

/**
 * Persist the edited value on APPLY. An out-of-bounds value throws instead, so
 * the panel reports ERROR rather than SAVED for a value it never stored.
 */
function buildStagedWriter(seconds: number): () => Promise<unknown> {
  return async () => {
    if (seconds < REFRESH_INTERVAL_MIN_S || seconds > REFRESH_INTERVAL_MAX_S) {
      throw new Error(
        `Online refresh interval must be ${REFRESH_INTERVAL_MIN_S}–${REFRESH_INTERVAL_MAX_S} seconds`,
      )
    }
    return settingsApi.put('land', 'refreshIntervalSec', seconds)
  }
}
</script>

<template>
  <BaseNumberSetting
    accessible-name="Online refresh interval in seconds"
    unit="seconds"
    :min-value="REFRESH_INTERVAL_MIN_S"
    :max-length="2"
    namespace="land"
    setting-key="refreshIntervalSec"
    :hydrate-from-db="hydrateIntervalFromDb"
    :read-from-store="() => landStore.refreshIntervalSec"
    :mirror-to-store="landStore.setRefreshIntervalSec"
    :build-staged-writer="buildStagedWriter"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
