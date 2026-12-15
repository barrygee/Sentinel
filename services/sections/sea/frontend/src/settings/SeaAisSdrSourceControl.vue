<template>
  <RadioSelect
    v-model="selectedRadioValue"
    accessible-name="AIS receive SDR"
    off-label="Not set — no off-grid AIS receiver"
    decode-name="Off-grid AIS decode"
    reservation-kind="AIS"
  />
</template>

<script setup lang="ts">
/**
 * Settings › SEA › Off Grid AIS SDR — which configured SDR radio is the AIS
 * receiver for the Sea map, the Sea twin of LAND's Off Grid APRS SDR.
 *
 * This control only *designates* the receiver (`sea.aisSdrRadioId`, staged into
 * APPLY CHANGES like the rest of the panel). The backend's `sea_ais_receiver`
 * sees the saved setting change and starts decoding, browser or not.
 *
 * Clearing the selection *does* act immediately, because the operator is
 * asking for the radio back: whatever is decoding is stopped here rather than
 * left holding the dongle.
 */
import { onMounted, ref, watch } from 'vue'
import RadioSelect from '@sentinel/shell-api/settings/RadioSelect.vue'
import { useRadio } from '@sentinel/shell-api/shell/useRadio'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

// The decoder is released through the radio platform's `radio.decoders` (F10).
const { radio } = useRadio()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()
const selectedRadioValue = ref('')
/** True while the persisted choice is written into the dropdown, so the model
 *  watcher does not stage a "change" that only restated the backend's value. */
let isHydrating = false

watch(
  selectedRadioValue,
  (nextValue) => {
    if (isHydrating) return
    const radioId = nextValue ? Number(nextValue) : null
    emit('stage', async () => {
      await settingsApi.put('sea', 'aisSdrRadioId', radioId)
      // Giving the radio back is confirmed here; the backend starts a new one.
      const decoders = radio.value?.decoders
      const decodingRadioId = decoders?.activeRadioId('ais') ?? null
      if (radioId === null && decoders && decodingRadioId !== null) {
        const stopped = await decoders.stop('ais', decodingRadioId)
        if (!stopped) throw new Error('Off-grid AIS decode could not be stopped')
      }
    })
  },
  { flush: 'sync' },
)

onMounted(async () => {
  const sea = await settingsApi.getNamespace('sea')
  const stored = sea?.aisSdrRadioId
  isHydrating = true
  selectedRadioValue.value = typeof stored === 'number' ? String(stored) : ''
  isHydrating = false
  // The backend resumes the persisted AIS radio on startup, so the database —
  // not the store's localStorage cache — is the truth about what is decoding.
  await radio.value?.decoders.refresh('ais')
})
</script>
