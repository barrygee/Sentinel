<template>
  <div class="mesh-radio-locations">
    <p v-if="note" class="mesh-radio-locations-note" role="status">{{ note }}</p>
    <MeshSendingSignIn
      v-if="needsSignIn"
      class="comms-mesh-theme mesh-radio-locations-sign-in"
      :api="commsMeshApi"
      @signed-in="read"
    />
    <ul v-if="radios.length > 0" class="mesh-radio-locations-list" aria-label="Mesh radios">
      <MeshRadioLocationRow
        v-for="radio in radios"
        :key="radio.publicKey"
        :radio="radio"
        :may-change="known!.signedIn"
        @changed="read"
      />
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › COMMS › MESH › Radio Locations — where each of the operator's mesh radios is. The radio
 * keeps its own location, so only the one that is connected can be changed. Saved at once rather
 * than with APPLY CHANGES, because the radio may have gone by then.
 */
import { computed } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useMeshRadios } from '@sentinel/meshcore/composables/useMeshRadios'
import MeshSendingSignIn from '@sentinel/meshcore/messages/MeshSendingSignIn.vue'
import { commsMeshApi } from '../composables/commsMesh'
import { MESH_SETTINGS_STATUS_POLL_MS } from '../constants/meshSettings'
import MeshRadioLocationRow from './MeshRadioLocationRow.vue'
import '../commsMeshTheme.css'

const settingsStore = useSettingsStore()
const { known, hasFailed, read } = useMeshRadios(
  commsMeshApi,
  computed(() => settingsStore.open),
  MESH_SETTINGS_STATUS_POLL_MS,
)

const radios = computed(() => known.value?.radios ?? [])
const needsSignIn = computed(
  () => radios.value.length > 0 && known.value!.loginSet && !known.value!.signedIn,
)
const note = computed(() => {
  if (known.value === null) return hasFailed.value ? 'Can’t be read just now.' : 'Checking…'
  if (radios.value.length === 0)
    return 'No radios yet. Each one appears here once it has connected.'
  if (!known.value.loginSet) return 'Turn on Transmit above to change a radio’s location.'
  return ''
})
</script>

<style scoped>
.mesh-radio-locations {
  display: grid;
  gap: 16px;
}

.mesh-radio-locations-note {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  color: var(--ink);
}

.mesh-radio-locations > .mesh-radio-locations-sign-in {
  max-width: 420px;
  padding: 0;
}

.mesh-radio-locations-list {
  display: grid;
  gap: 28px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
