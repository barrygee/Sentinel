<script setup lang="ts">
/**
 * Settings › LAND › Off Grid KISS TNC — the `host:port` of a TNC on the network
 * that Land also reads APRS from while off grid (Direwolf's KISS-over-TCP port,
 * a hardware TNC behind a serial-to-TCP bridge, a radio with a built-in TNC),
 * with or without the Off Grid APRS SDR. Blank means none. The backend's
 * `aprs_kiss` connects to it and never writes, so it can't transmit. A thin
 * wrapper around BaseTextSetting.
 */
import { useLandStore } from '../stores/land'
import { DEFAULT_KISS_TCP_PORT, aprsKissServerError } from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseTextSetting from '@sentinel/shell-api/settings/BaseTextSetting.vue'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads `land.aprsKissServer` into the store. */
async function hydrateKissServerFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const raw = data?.aprsKissServer
  landStore.setAprsKissServer(typeof raw === 'string' ? raw : '')
}
</script>

<template>
  <BaseTextSetting
    accessible-name="Off grid KISS TNC host and port"
    :placeholder="`Optional — e.g. 192.168.1.20:${DEFAULT_KISS_TCP_PORT}`"
    :max-length="260"
    :validate="aprsKissServerError"
    namespace="land"
    setting-key="aprsKissServer"
    :hydrate-from-db="hydrateKissServerFromDb"
    :read-from-store="() => landStore.aprsKissServer"
    :mirror-to-store="landStore.setAprsKissServer"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
