<script setup lang="ts">
/**
 * Settings › LAND › APRS-IS Callsign — the optional name Land's online feed
 * logs in to APRS-IS with. The login is always read-only (passcode -1), so no
 * passcode is asked for; left blank, the backend logs in with a generated
 * read-only name. A thin wrapper around BaseTextSetting.
 */
import { useLandStore } from '../stores/land'
import { aprsIsCallsignError } from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseTextSetting from '@sentinel/shell-api/settings/BaseTextSetting.vue'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads `land.aprsIsCallsign` into the store. */
async function hydrateCallsignFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const raw = data?.aprsIsCallsign
  landStore.setAprsIsCallsign(typeof raw === 'string' ? raw : '')
}
</script>

<template>
  <BaseTextSetting
    accessible-name="APRS-IS callsign"
    placeholder="Optional — e.g. M0ABC"
    :max-length="9"
    :validate="aprsIsCallsignError"
    namespace="land"
    setting-key="aprsIsCallsign"
    :hydrate-from-db="hydrateCallsignFromDb"
    :read-from-store="() => landStore.aprsIsCallsign"
    :mirror-to-store="landStore.setAprsIsCallsign"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
