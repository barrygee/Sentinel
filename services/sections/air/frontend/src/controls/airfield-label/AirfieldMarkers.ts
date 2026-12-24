/**
 * Airport and military base labels on the AIR map: the shared map-kit
 * `SiteMarkers`, drawn beneath the aircraft and in each kind's colours.
 *
 * Each site is a dot, black for civil and the theme's green for
 * military (lime, or sage on MINT), until it is
 * hovered or clicked; its label then opens over the dot. An aircraft over a
 * site takes the hover and the click.
 */
import type * as maplibregl from 'maplibre-gl'
import {
  CIVIL_SITE_COLOURS,
  SiteMarkers,
  type SiteMarker,
  type SiteMarkerColours,
} from '@sentinel/map-kit/controls/site-markers/SiteMarkers'
import { currentMapTheme, themeAccentColor } from '@sentinel/map-kit/utils/mapTheme'

/** Whose airfield it is, which sets its colours. */
export type AirfieldKind = 'civil' | 'military'

/** One airfield on the map. */
export type AirfieldSite = SiteMarker

/** The dot layer of each kind. */
export const AIRFIELD_LAYER_IDS: Readonly<Record<AirfieldKind, string>> = {
  civil: 'airfield-labels-civil',
  military: 'airfield-labels-military',
}

/** The layer each kind opens its labels on. */
export const AIRFIELD_OPEN_LABEL_LAYER_IDS: Readonly<Record<AirfieldKind, string>> = {
  civil: 'airfield-labels-civil-open',
  military: 'airfield-labels-military-open',
}

/**
 * Bottom to top, for `AdsbLiveControl` to keep beneath the aircraft. Every dot
 * comes first, so an open label is never crossed by the other kind's dots.
 */
export const AIRFIELD_LAYER_ORDER: readonly string[] = [
  ...Object.values(AIRFIELD_LAYER_IDS),
  ...Object.values(AIRFIELD_OPEN_LABEL_LAYER_IDS),
]

/** Military is the map theme's accent green, on a dark shade of the same green. */
function militaryColours(): SiteMarkerColours {
  const accent = themeAccentColor()
  const block = currentMapTheme() === 'mint' ? '#2c3a31' : '#4d6600'
  return { closedDot: accent, accent, block }
}

/** Colours per kind: civil is the shared civil look; military follows the theme. */
const KIND_COLOURS: Readonly<Record<AirfieldKind, SiteMarkerColours | (() => SiteMarkerColours)>> =
  {
    civil: CIVIL_SITE_COLOURS,
    military: militaryColours,
  }

/** One control's airfield labels. */
export class AirfieldMarkers extends SiteMarkers {
  constructor(map: maplibregl.Map, sites: readonly AirfieldSite[], kind: AirfieldKind) {
    super(map, sites, {
      dotLayerId: AIRFIELD_LAYER_IDS[kind],
      labelLayerId: AIRFIELD_OPEN_LABEL_LAYER_IDS[kind],
      colours: KIND_COLOURS[kind],
      beneathLayerId: 'adsb-trail-line',
      priorityLayerId: 'adsb-hit',
    })
  }
}
