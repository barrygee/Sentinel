<script setup lang="ts">
/**
 * Settings › COMMS › KISS TNC — the `host:port` of a TNC on the network
 * that Comms also reads APRS from (Direwolf's KISS-over-TCP port,
 * a hardware TNC behind a serial-to-TCP bridge, a radio with a built-in TNC),
 * with or without the APRS SDR. Blank means none. The backend's
 * `aprs_kiss` connects to it and never writes, so it can't transmit. A thin
 * wrapper around BaseTextSetting.
 */
import { useCommsStore } from '../stores/comms'
import { DEFAULT_KISS_TCP_PORT, aprsKissServerError } from '../constants/aprsKiss'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseTextSetting from '@sentinel/shell-api/settings/BaseTextSetting.vue'

const commsStore = useCommsStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads `comms.aprsKissServer` into the store. */
async function hydrateKissServerFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('comms')
  const raw = data?.aprsKissServer
  commsStore.setAprsKissServer(typeof raw === 'string' ? raw : '')
}
</script>

<template>
  <BaseTextSetting
    accessible-name="KISS TNC host and port"
    :placeholder="`Optional — e.g. 192.168.1.20:${DEFAULT_KISS_TCP_PORT}`"
    :max-length="260"
    :validate="aprsKissServerError"
    namespace="comms"
    setting-key="aprsKissServer"
    :hydrate-from-db="hydrateKissServerFromDb"
    :read-from-store="() => commsStore.aprsKissServer"
    :mirror-to-store="commsStore.setAprsKissServer"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
