import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

/**
 * Whether Comms's APRS layer has anything to show: an SDR designated under
 * Settings › COMMS › APRS SDR (`comms.aprsSdrRadioId`, started by the
 * backend's `aprs_receiver.py`), or a KISS TNC on the network
 * (`comms.aprsKissServer`, read by `aprs_kiss.py`). Either is enough.
 *
 * Reads the reactive settings store, so it can be used inside a `computed` or
 * a render.
 */
export function hasAprsSource(): boolean {
  const settingsStore = useSettingsStore()
  const radioId = settingsStore.getSetting<unknown>('comms', 'aprsSdrRadioId', null)
  const kissServer = settingsStore.getSetting<unknown>('comms', 'aprsKissServer', '')
  return typeof radioId === 'number' || (typeof kissServer === 'string' && kissServer.trim() !== '')
}
