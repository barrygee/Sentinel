<template>
  <div class="settings-datasource-wrap">
    <div class="settings-datasource-row settings-datasource-row--bare">
      <input
        v-model="inputText"
        type="text"
        class="settings-datasource-input"
        aria-label="Online data source, APRS-IS server host and port"
        :aria-invalid="errorMessage !== null"
        :aria-describedby="errorMessage ? errorId : undefined"
        :placeholder="DEFAULT_APRS_IS_SERVER"
        maxlength="260"
        spellcheck="false"
        autocomplete="off"
        @input="onInput"
        @keydown.enter="emit('commit')"
      />
    </div>
    <p v-if="errorMessage" :id="errorId" class="land-aprs-is-server-error" role="alert">
      {{ errorMessage }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › LAND › Online Data Source — the APRS-IS `host:port` Land's online
 * APRS feed connects to, shown as the address itself. A blank stored value
 * means the core rotation on its filter port (`DEFAULT_APRS_IS_SERVER`), which
 * the field then shows. Drawn as the same full-width ruled row as AIR's
 * Online Data Source (`OnlineSourceControl`), but checked as `host:port`
 * rather than a URL, since APRS-IS is a plain TCP stream.
 */
import { computed, ref, useId, watch } from 'vue'
import { useLandStore } from '../stores/land'
import { DEFAULT_APRS_IS_SERVER, aprsIsServerError } from '../constants/aprsIs'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useStagedSetting } from '@sentinel/shell-api/settings/useStagedSetting'
import '@sentinel/shell-api/settings/styles/datasourceRow.css'

const landStore = useLandStore()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()
const errorId = useId()

/**
 * Reads `land.aprsIsServer` into the store. Blank (an older install, or a
 * cleared field) means the default rotation, so the field shows that address
 * as its value, as AIR's Online Data Source shows its URL, rather than an
 * empty box with a grey placeholder.
 */
async function hydrateServerFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('land')
  const raw = data?.aprsIsServer
  const server = typeof raw === 'string' ? raw.trim() : ''
  landStore.setAprsIsServer(server || DEFAULT_APRS_IS_SERVER)
}

const { value, applyChange } = useStagedSetting<string>({
  namespace: 'land',
  key: 'aprsIsServer',
  hydrateFromDb: hydrateServerFromDb,
  readFromStore: () => landStore.aprsIsServer,
  mirrorToStore: landStore.setAprsIsServer,
  stageWrite: (stagedWriter) => emit('stage', stagedWriter),
})

/** The text being edited, apart from the committed value so a bad entry isn't staged. */
const inputText = ref(value.value)
const errorMessage = computed(() => aprsIsServerError(inputText.value))

// A DB hydrate or config-file re-sync replaces the text unless it is already that value.
watch(value, (newValue) => {
  if (inputText.value !== newValue) inputText.value = newValue
})

function onInput(): void {
  if (errorMessage.value !== null) return
  applyChange(inputText.value.trim())
}
</script>

<style scoped>
.land-aprs-is-server-error {
  margin: -8px 0 0;
  font-size: var(--settings-text-small);
  color: var(--sev-error);
}
</style>
