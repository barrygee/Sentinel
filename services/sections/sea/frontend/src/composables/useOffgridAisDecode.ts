import { computed, watch } from 'vue'
import { useRadio } from '@sentinel/shell-api/shell/useRadio'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

/**
 * Runs AIS decode for the Sea domain: tunes the designated SDR to the AIS
 * channels and keeps it decoding. The radio is Sea's only source, so it decodes
 * whatever connectivity mode is stored.
 *
 * Two settings decide this between them, and they mean different things:
 *   * `sea.aisSdrRadioId` — which radio is *designated* the AIS receiver
 *     (chosen in Settings › SEA, see `SeaAisSdrSourceControl`);
 *   * `sdr.ais_radio_id` — which radio is *actually decoding*, owned by the
 *     backend and persisted so decode resumes after a restart.
 * This composable is what turns the first into the second.
 *
 * **The backend is the authority now.** Sea's AIS receiver
 * (`sentinel_sea/services/sea_ais_receiver.py`) starts and stops decode itself at
 * startup and on every change to the designated radio, so decoding no longer
 * waits for this page. This composable remains as a prompt on entering Sea;
 * starting the radio already decoding is a no-op server-side.
 *
 * **Starts on entering Sea, but does not stop on leaving it.** Unlike the AIR
 * ADS-B claim, which hands the dongle back as soon as you navigate away, AIS
 * decode is left running in the background once started. A vessel picture is
 * built up over minutes from scattered transmissions, so tearing it down on
 * every navigation would mean starting from an empty map each time Sea is
 * opened. Decode stops when the operator clears the radio in Settings.
 */
export function useOffgridAisDecode() {
  // Decode runs through the radio platform's `radio.decoders` (F10).
  const { radio } = useRadio()
  const settingsStore = useSettingsStore()

  /** The radio designated as the AIS receiver, or null when none is set. */
  const designatedRadioId = computed<number | null>(() => {
    const configured = settingsStore.getSetting<number | null>('sea', 'aisSdrRadioId', null)
    return typeof configured === 'number' ? configured : null
  })

  watch(
    designatedRadioId,
    async (nextRadioId) => {
      const decoders = radio.value?.decoders
      // No radio platform registered: there is nothing to decode on.
      if (!decoders) return
      if (nextRadioId !== null) {
        // The backend runs a single AIS bridge, so starting on another radio
        // hands decode over rather than running two — no explicit stop first.
        // Starting one that is already decoding is a no-op server-side.
        await decoders.start('ais', nextRadioId)
        return
      }
      // The radio was cleared: release whatever is decoding.
      const decodingRadioId = decoders.activeRadioId('ais')
      if (decodingRadioId !== null) await decoders.stop('ais', decodingRadioId)
    },
    { immediate: true },
  )

  return {
    /** The radio designated as the AIS receiver, or null. */
    designatedRadioId,
  }
}
