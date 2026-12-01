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
import type { AttributionControlOptions } from 'maplibre-gl'

/**
 * Options for MapLibre's attribution control on every Sentinel map.
 *
 * `compact` is the least intrusive display OpenStreetMap's attribution
 * guidelines allow (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines):
 * MapLibre shows the full credit when the map loads, then collapses it to a
 * small (i) button the first time the user drags the map. The button expands
 * it again, so the licence details stay one click away.
 */
export const MAP_ATTRIBUTION_CONTROL: AttributionControlOptions = { compact: true }

/**
 * Credit for the terrain contours, attached to their source so it only shows
 * while terrain is on. Mapterhorn builds its elevation data from many national
 * datasets, several under CC BY 4.0; its attribution page lists every one.
 * Kept to the shortest form each provider accepts, so the credit stays small.
 */
export const TERRAIN_ATTRIBUTION =
  '<a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener">© Mapterhorn</a>'
