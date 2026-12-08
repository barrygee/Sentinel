<template>
  <LocalAuthGate>
    <div class="sdr-devices-accordion sdr-devices-accordion--flat config-transfer">
      <p class="config-transfer-note sdr-devices-note">Passwords are never written to the file.</p>
      <ConfigInlineEditor @stage="(apply) => emit('stage', apply)">
        <template #actions>
          <BaseButton
            type="button"
            variant="ghost"
            class="sdr-devices-btn"
            :disabled="busy"
            @click="exportFile"
          >
            DOWNLOAD
          </BaseButton>
        </template>
      </ConfigInlineEditor>
      <p v-if="errorMessage" class="sdr-devices-form-error config-transfer-error" role="alert">
        {{ errorMessage }}
      </p>
    </div>
  </LocalAuthGate>
</template>

<script setup lang="ts">
/**
 * `ConfigTransferControl` — the CONFIGURATION card: this machine's SDR
 * Manager configuration, edited in place (`ConfigInlineEditor`, staged for
 * APPLY CHANGES) or downloaded as a JSON file.
 *
 * The download is fetched and saved by the page rather than linked, so a
 * signed-out browser gets an error here instead of a bare 401 page.
 */
import { ref } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import * as api from '../../api/sdrManagerLocalApi'
import { configErrorMessage } from '../../utils/errorMessages'
import LocalAuthGate from '../auth/LocalAuthGate.vue'
import ConfigInlineEditor from './ConfigInlineEditor.vue'
import { CONFIG_EXPORT_FILE_NAME } from './configExport'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const emit = defineEmits<{ stage: [apply: () => Promise<void>] }>()

const busy = ref(false)
const errorMessage = ref<string | null>(null)

async function exportFile(): Promise<void> {
  busy.value = true
  errorMessage.value = null
  try {
    const config = await api.getConfig()
    const blob = new Blob([`${JSON.stringify(config, null, 2)}\n`], { type: 'application/json' })
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = CONFIG_EXPORT_FILE_NAME
    link.click()
    URL.revokeObjectURL(objectUrl)
  } catch (error) {
    errorMessage.value = configErrorMessage(error, 'Could not read this machine’s configuration.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.config-transfer-error {
  margin-left: 0;
}
</style>
