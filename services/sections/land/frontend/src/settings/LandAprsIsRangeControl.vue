<script setup lang="ts">
/**
 * Settings › LAND › APRS-IS Range — how far around the APRS-IS Centre (this
 * machine or an SDR host) Land's online feed asks APRS-IS for (the server-side
 * `r/` range filter), in kilometres. A thin wrapper around BaseNumberSetting; a
 * value outside
 * 1–500 km (the backend's bounds) fails on APPLY rather than being stored.
 */
import { useLandStore } from '../stores/land'
import { APRS_IS_RANGE_MAX_KM, APRS_IS_RANGE_MIN_KM } from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseNumberSetting from '@sentinel/shell-api/settings/BaseNumberSetting.vue'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** True for a whole number of kilometres the backend accepts. */
function isAcceptedRange(kilometres: number): boolean {
  return kilometres >= APRS_IS_RANGE_MIN_KM && kilometres <= APRS_IS_RANGE_MAX_KM
}

/** Reads `land.aprsIsRangeKm` and mirrors a valid value into the store. */
async function hydrateRangeFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const kilometres = Number(data?.aprsIsRangeKm)
  if (Number.isFinite(kilometres) && isAcceptedRange(kilometres)) {
    landStore.setAprsIsRangeKm(kilometres)
  }
}

/**
 * Persist the edited value on APPLY. An out-of-bounds value throws instead, so
 * the panel reports ERROR rather than SAVED for a value it never stored.
 */
function buildStagedWriter(kilometres: number): () => Promise<unknown> {
  return async () => {
    if (!isAcceptedRange(kilometres)) {
      throw new Error(`APRS-IS range must be ${APRS_IS_RANGE_MIN_KM}–${APRS_IS_RANGE_MAX_KM} km`)
    }
    return settingsApi.put('land', 'aprsIsRangeKm', kilometres)
  }
}
</script>

<template>
  <BaseNumberSetting
    accessible-name="APRS-IS range in kilometres"
    unit="km"
    :min-value="APRS_IS_RANGE_MIN_KM"
    :max-length="3"
    namespace="land"
    setting-key="aprsIsRangeKm"
    :hydrate-from-db="hydrateRangeFromDb"
    :read-from-store="() => landStore.aprsIsRangeKm"
    :mirror-to-store="landStore.setAprsIsRangeKm"
    :build-staged-writer="buildStagedWriter"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
