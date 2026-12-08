import { resolveSectionMode } from '@sentinel/shell-api/utils/sourceMode'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'

/**
 * Where Land's APRS traffic comes from right now, and whether there is any.
 *
 * Land follows its source switch like Sea: online the backend reads APRS-IS
 * (`sentinel_land/services/aprs_is.py`), which needs nothing set up here, and
 * off grid it decodes the radio designated under Settings › LAND › Off Grid
 * APRS SDR (`land.aprsSdrRadioId`, started by `aprs_receiver.py`) and/or reads
 * a KISS TNC on the network (`land.aprsKissServer`, `aprs_kiss.py`). So the
 * APRS layer has a source online always, and off grid once either is set.
 *
 * The mode is resolved exactly as the backend's `resolve_effective_mode` does
 * (Land's own `sourceOverride`, else the app-wide mode), or the map would offer
 * a layer the backend isn't feeding. Reads reactive stores, so it can be used
 * inside a `computed` or a render.
 */
export interface AprsSourceState {
  /** True when Land reads its APRS off grid, from an SDR. */
  isOffgrid: boolean
  /** The radio designated as the off-grid APRS receiver, or null. */
  designatedRadioId: number | null
  /** True when a KISS TNC address is set for off grid. */
  hasKissTnc: boolean
  /** True when the APRS layer can show anything: online, or off grid with a radio or TNC. */
  hasSource: boolean
}

/** The current {@link AprsSourceState}, read from the settings and app stores. */
export function readAprsSource(): AprsSourceState {
  const settingsStore = useSettingsStore()
  const appStore = useAppStore()
  const isOffgrid =
    resolveSectionMode(
      settingsStore.getSetting<unknown>('land', 'sourceOverride', null),
      appStore.connectivityMode,
    ) === 'offgrid'
  const configured = settingsStore.getSetting<unknown>('land', 'aprsSdrRadioId', null)
  const designatedRadioId = typeof configured === 'number' ? configured : null
  const kissServer = settingsStore.getSetting<unknown>('land', 'aprsKissServer', '')
  const hasKissTnc = typeof kissServer === 'string' && kissServer.trim() !== ''
  return {
    isOffgrid,
    designatedRadioId,
    hasKissTnc,
    hasSource: !isOffgrid || designatedRadioId !== null || hasKissTnc,
  }
}
