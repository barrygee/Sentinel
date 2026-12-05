<template>
  <RadioSelect
    v-model="selectedRadioValue"
    accessible-name="Off-grid APRS receive SDR"
    off-label="Not set — no off-grid APRS receiver"
    decode-name="Off-grid APRS decode"
    reservation-kind="APRS"
  />
</template>

<script setup lang="ts">
/**
 * Settings › LAND › Off Grid APRS SDR — which configured SDR radio receives
 * APRS when Land is off grid; the twin of SEA's `SeaAisSdrSourceControl`.
 *
 * This control only *designates* the receiver (`land.aprsSdrRadioId`, staged
 * into APPLY CHANGES like the rest of the panel). It does not start decoding:
 * online, Land's APRS comes from APRS-IS, and holding a dongle to duplicate it
 * would only keep the radio from anything else. The backend's
 * `aprs_receiver` starts decode on this radio whenever Land is off grid, and
 * stops it when Land goes online, browser or not.
 *
 * Clearing the selection *does* act immediately, because the operator is
 * asking for the radio back: whatever is decoding is stopped here.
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
      await settingsApi.put('land', 'aprsSdrRadioId', radioId)
      // Giving the radio back takes effect now; taking one waits for the
      // backend, which starts it only while Land is off grid.
      const decoders = radio.value?.decoders
      const decodingRadioId = decoders?.activeRadioId('aprs') ?? null
      if (radioId === null && decoders && decodingRadioId !== null) {
        const stopped = await decoders.stop('aprs', decodingRadioId)
        if (!stopped) throw new Error('Off-grid APRS decode could not be stopped')
      }
    })
  },
  // Synchronous so the `isHydrating` flag still stands when the watcher runs.
  { flush: 'sync' },
)

onMounted(async () => {
  const land = await settingsApi.getNamespace('land')
  const stored = land?.aprsSdrRadioId
  isHydrating = true
  selectedRadioValue.value = typeof stored === 'number' ? String(stored) : ''
  isHydrating = false
  // The backend resumes the persisted APRS radio on startup, so the database —
  // not the store's localStorage cache — is the truth about what is decoding.
  await radio.value?.decoders.refresh('aprs')
})
</script>
