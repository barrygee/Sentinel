<script setup lang="ts">
/**
 * Settings › LAND › Online Data Source — the APRS-IS `host:port` Land's online APRS feed
 * connects to. Blank means the core rotation on its filter port
 * (`DEFAULT_APRS_IS_SERVER`). A thin wrapper around BaseTextSetting.
 */
import { useLandStore } from '../stores/land'
import { DEFAULT_APRS_IS_SERVER, aprsIsServerError } from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import BaseTextSetting from '@sentinel/shell-api/settings/BaseTextSetting.vue'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

/** Reads `land.aprsIsServer` into the store. */
async function hydrateServerFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const raw = data?.aprsIsServer
  landStore.setAprsIsServer(typeof raw === 'string' ? raw : '')
}
</script>

<template>
  <BaseTextSetting
    accessible-name="Online data source, APRS-IS server host and port"
    :placeholder="DEFAULT_APRS_IS_SERVER"
    :max-length="260"
    :validate="aprsIsServerError"
    namespace="land"
    setting-key="aprsIsServer"
    :hydrate-from-db="hydrateServerFromDb"
    :read-from-store="() => landStore.aprsIsServer"
    :mirror-to-store="landStore.setAprsIsServer"
    @stage="emit('stage', $event)"
    @commit="emit('commit')"
  />
</template>
