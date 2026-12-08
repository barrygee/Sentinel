import { computed, type ComputedRef, type Ref } from 'vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import { formatLatitude, formatLongitude } from '@sentinel/map-kit/utils/locationUtils'
import { siteLabel } from '@sentinel/map-kit/utils/sdrManagerSiteLabel'
import type { LatLon, LocationChoice } from '@sentinel/map-kit/composables/useLocationChoices'

/**
 * The places Land's Range Origin can be: this machine, or wherever Land's APRS
 * receiver SDR (Settings › LAND › Off Grid APRS SDR) is. The receiver is stored
 * as a role, not a radio, so the backend follows a change of receiver without
 * this setting being picked again.
 *
 * A centre pinned to one SDR host (offered before the receiver choice existed)
 * is still listed while it is the stored value, so the operator can see what is
 * in force and move off it.
 */

/** What `land.aprsRangeOrigin` names. */
export type AprsRangeOriginKind = 'user' | 'aprs-receiver' | 'sdr-manager'

/** The stored `land.aprsRangeOrigin`. */
export interface AprsRangeOriginSetting {
  kind: AprsRangeOriginKind
  /** Which SDR host, only for the legacy `sdr-manager` kind. */
  sdrManagerHostId: number | null
}

/** A choice in the list, with the setting a pick of it stores. */
export interface AprsRangeOriginChoice extends LocationChoice {
  setting: AprsRangeOriginSetting
}

const THIS_MACHINE: AprsRangeOriginSetting = { kind: 'user', sdrManagerHostId: null }
const APRS_RECEIVER: AprsRangeOriginSetting = { kind: 'aprs-receiver', sdrManagerHostId: null }

/** Coordinates as the map writes them. */
function coordinates(place: LatLon): string {
  return `${formatLatitude(place.lat)} ${formatLongitude(place.lon)}`
}

/**
 * @param setting the stored choice, read reactively.
 * @param savedLocation this machine's location as saved in Settings, the only
 *   one the backend can see.
 * @param receiver the radio designated as Land's APRS receiver, or null.
 */
export function useAprsRangeOriginChoices(
  setting: Ref<AprsRangeOriginSetting>,
  savedLocation: ComputedRef<LatLon | null>,
  receiver: Ref<RadioSummary | null>,
): ComputedRef<AprsRangeOriginChoice[]> {
  const appStore = useAppStore()
  const sdrManagerSitesStore = useSdrManagerSitesStore()

  /** The receiver's position: its SDR host's, or the one a plain rtl_tcp radio was given. */
  const receiverPosition = computed<LatLon | null>(() => {
    const radio = receiver.value
    if (!radio) return null
    if (radio.sdrManagerHostId != null) {
      const site = sdrManagerSitesStore.sites.find((item) => item.id === radio.sdrManagerHostId)
      return site ? { lat: site.latitude, lon: site.longitude } : null
    }
    if (radio.latitude == null || radio.longitude == null) return null
    return { lat: radio.latitude, lon: radio.longitude }
  })

  /** The receiver row: always listed, so the option is discoverable before one is set. */
  const receiverChoice = computed<AprsRangeOriginChoice>(() => {
    const radio = receiver.value
    const position = receiverPosition.value
    let detail = 'Set an Off Grid APRS SDR first'
    if (radio) detail = position ? coordinates(position) : 'This SDR has no position yet'
    return {
      key: 'aprs-receiver',
      name: radio ? `APRS receiver: ${radio.name || `Radio ${radio.id}`}` : 'APRS receiver',
      detail,
      sdrManagerHostId: null,
      disabled: position === null,
      selected: setting.value.kind === 'aprs-receiver',
      setting: APRS_RECEIVER,
    }
  })

  /** The legacy pinned host, listed only while it is the stored value. */
  const pinnedHostChoice = computed<AprsRangeOriginChoice | null>(() => {
    const { kind, sdrManagerHostId } = setting.value
    if (kind !== 'sdr-manager' || sdrManagerHostId === null) return null
    const site = sdrManagerSitesStore.sites.find((item) => item.id === sdrManagerHostId)
    return {
      key: `sdr-manager:${sdrManagerHostId}`,
      name: site ? siteLabel(site) : `SDR host ${sdrManagerHostId}`,
      detail: site ? coordinates({ lat: site.latitude, lon: site.longitude }) : 'Not available',
      sdrManagerHostId,
      disabled: false,
      selected: true,
      setting: { kind, sdrManagerHostId },
    }
  })

  return computed<AprsRangeOriginChoice[]>(() => {
    const own = savedLocation.value
    const list: AprsRangeOriginChoice[] = [
      {
        key: 'user',
        name: appStore.thisMachineLabel,
        detail: own ? coordinates(own) : 'Set this machine’s location first',
        sdrManagerHostId: null,
        disabled: own === null,
        selected: setting.value.kind === 'user',
        setting: THIS_MACHINE,
      },
      receiverChoice.value,
    ]
    if (pinnedHostChoice.value) list.push(pinnedHostChoice.value)
    return list
  })
}
