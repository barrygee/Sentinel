import { computed, type ComputedRef, type Ref } from 'vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { haversineNm } from '@sentinel/map-kit/utils/distanceUtils'
import { formatLatitude, formatLongitude } from '@sentinel/map-kit/utils/locationUtils'
import { siteLabel } from '@sentinel/map-kit/utils/sdrManagerSiteLabel'

/**
 * The places a setting can be centred on: this machine's own position, or one
 * of the other SDR host sites — the choice the range-ring origin offers, shared
 * so every setting that needs "a point" offers the same list (Land's APRS-IS
 * centre is the second).
 *
 * This machine's own SDR Manager is not listed again: it stands where this
 * machine does, so the two are one entry, and a choice pinned to it shows as
 * that entry.
 */

/** Which kind of place is chosen. */
export type LocationChoiceKind = 'user' | 'sdr-manager'

/** A stored choice — what to centre on, not where that currently is. */
export interface LocationChoiceSetting {
  kind: LocationChoiceKind
  /** Which SDR host, when `kind` is `sdr-manager`. */
  sdrManagerHostId: number | null
}

/** One place in the list, as `LocationChoiceGroup` shows it. */
export interface LocationChoice {
  key: string
  name: string
  /** Coordinates, plus distance from this machine where that is known. */
  detail: string
  /** Which SDR host this is, or null for this machine's own position. */
  sdrManagerHostId: number | null
  /** A place with no position: listed for context, but not choosable. */
  disabled: boolean
  selected: boolean
}

/** A position in degrees. */
export interface LatLon {
  lat: number
  lon: number
}

/**
 * The choices for a setting, with the current one marked.
 *
 * @param setting the stored choice, read reactively.
 * @param ownLocation this machine's position for the first entry. The range
 *   rings pass the live ⊙ fix (which may come from the browser); a setting the
 *   backend resolves passes the location saved in Settings, since that is the
 *   only one the backend can see.
 * @param noOwnLocationText what the first entry says when there is no position.
 */
export function useLocationChoices(
  setting: Ref<LocationChoiceSetting> | ComputedRef<LocationChoiceSetting>,
  ownLocation: Ref<LatLon | null> | ComputedRef<LatLon | null>,
  noOwnLocationText = 'Set your location first',
): ComputedRef<LocationChoice[]> {
  const appStore = useAppStore()
  const sdrManagerSitesStore = useSdrManagerSitesStore()

  /** Coordinates as the panel writes them, with the distance from here appended. */
  function placeDetail(lat: number, lon: number, withDistance: boolean): string {
    const coords = `${formatLatitude(lat)} ${formatLongitude(lon)}`
    const own = ownLocation.value
    if (!withDistance || !own) return coords
    return `${coords} - ${Math.round(haversineNm(own.lat, own.lon, lat, lon))} NM`
  }

  /** The pinned host is this machine's own SDR Manager, which the first entry already stands for. */
  const pinnedToThisMachine = computed(
    () =>
      setting.value.kind === 'sdr-manager' &&
      sdrManagerSitesStore.sites.some(
        (site) => site.is_local && site.id === setting.value.sdrManagerHostId,
      ),
  )

  return computed<LocationChoice[]>(() => {
    const own = ownLocation.value
    const list: LocationChoice[] = [
      {
        key: 'user',
        name: appStore.thisMachineLabel,
        detail: own ? placeDetail(own.lat, own.lon, false) : noOwnLocationText,
        sdrManagerHostId: null,
        disabled: own === null,
        selected: setting.value.kind === 'user' || pinnedToThisMachine.value,
      },
    ]
    for (const site of sdrManagerSitesStore.sites) {
      if (site.is_local) continue
      list.push({
        key: `sdr-manager:${site.id}`,
        name: siteLabel(site),
        detail: placeDetail(site.latitude, site.longitude, true),
        sdrManagerHostId: site.id,
        disabled: false,
        selected:
          setting.value.kind === 'sdr-manager' && setting.value.sdrManagerHostId === site.id,
      })
    }
    return list
  })
}
