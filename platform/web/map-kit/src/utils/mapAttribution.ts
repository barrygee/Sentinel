/**
 * Map data credits (attribution) shared by every Sentinel map.
 *
 * Every basemap Sentinel draws is OpenStreetMap data (online via OpenFreeMap,
 * offline via Protomaps builds), and OpenStreetMap's licence (ODbL) requires a
 * visible credit on the map itself: a note in the README or NOTICE file does
 * not count. The credit text lives on each style's sources (`attribution` in
 * `frontend/assets/fiord*.json`, copied into the light styles by
 * `frontend/scripts/build_light_basemap.py`) so the right providers show in
 * each mode; this module only decides how the credit is displayed.
 */
import type { AttributionControlOptions, Map as MapLibreMap, MapLibreEvent } from 'maplibre-gl'

/**
 * Options for MapLibre's attribution control on every Sentinel map.
 *
 * `compact: false` keeps MapLibre from ever collapsing the credit to its (i)
 * button: the credit shows in full when the map loads, and
 * `hideMapCreditOnFirstMove` removes it once the user moves the map.
 * OpenStreetMap's attribution guidelines
 * (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) allow a
 * credit that disappears on map interaction as long as the licence details
 * stay findable in the app: the "Map data credits" footnote at the bottom of
 * Settings › App Settings.
 */
export const MAP_ATTRIBUTION_CONTROL: AttributionControlOptions = { compact: false }

/** Class that hides the credit once the user has moved the map (MapLibreMap.vue's styles). */
export const MAP_CREDIT_HIDDEN_CLASS = 'map-credit-hidden'

/**
 * Hide `map`'s credit the first time the USER moves the map: a drag, a scroll
 * or pinch zoom, or a keyboard pan. MapLibre only sets `originalEvent` on
 * moves that come from input, so the app's own camera moves (the first
 * framing, following a tracked aircraft) leave the credit in place.
 *
 * The listener removes itself after hiding the credit, which stays hidden
 * until the map is created again.
 */
export function hideMapCreditOnFirstMove(map: MapLibreMap): void {
  const hideOnUserMove = (event: MapLibreEvent<unknown>): void => {
    if (!event.originalEvent) return
    map
      .getContainer()
      .querySelector('.maplibregl-ctrl-attrib')
      ?.classList.add(MAP_CREDIT_HIDDEN_CLASS)
    map.off('movestart', hideOnUserMove)
  }
  map.on('movestart', hideOnUserMove)
}

/**
 * Credit for the terrain contours, attached to their source so it only shows
 * while terrain is on. Mapterhorn builds its elevation data from many national
 * datasets, several under CC BY 4.0; its attribution page lists every one.
 * Kept to the shortest form each provider accepts, so the credit stays small.
 */
export const TERRAIN_ATTRIBUTION =
  '<a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener">© Mapterhorn</a>'
