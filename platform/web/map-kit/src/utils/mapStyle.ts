import type { Map, StyleSpecification, TransformStyleFunction } from 'maplibre-gl'
import type { MapTheme } from '@sentinel/shell-api/stores/theme'

/**
 * Make a style's `sprite` URL absolute against the page origin.
 *
 * The bundled fiord styles point at `/assets/sprites/ofm`, relative on purpose:
 * Sentinel is served from whatever address the host has, so the JSON cannot
 * name one. MapLibre 6 parses the sprite URL with `new URL()` and rejects a
 * relative one outright ("Invalid sprite URL … must be absolute"), which left
 * every basemap blank after the upgrade. Glyphs and tiles are fetched through
 * the request manager and resolve relatively as before, so only `sprite` needs
 * the help. An already-absolute sprite (or a multi-sprite array) is left alone.
 */
export const absoluteSpriteTransform: TransformStyleFunction = (
  _previous: StyleSpecification | undefined,
  next: StyleSpecification,
): StyleSpecification => {
  if (typeof next.sprite !== 'string' || !next.sprite.startsWith('/')) return next
  return { ...next, sprite: new URL(next.sprite, window.location.origin).toString() }
}

/** The tile URL every bundled basemap style reads its vector tiles from. */
const BASEMAP_TILES_URL = '/api/offline-map/basemap/{z}/{x}/{y}'
/**
 * The area-picker's tile URL: downloaded tiles where there are some, live
 * tiles from the planet build everywhere else (see the backend's
 * `preview_source`), so an area can be chosen before anything is downloaded.
 */
const PREVIEW_TILES_URL = '/api/offline-map/preview/{z}/{x}/{y}'

/** Options for `setMapStyle`. */
export interface MapStyleOptions {
  /**
   * Read the basemap from the live preview tiles instead of the downloaded
   * ones. Only the Settings › Offline Maps area map sets it: every other map
   * stays off grid.
   */
  previewTiles?: boolean
}

/** `absoluteSpriteTransform`, plus pointing the basemap at the preview tiles. */
export const previewTilesTransform: TransformStyleFunction = (
  previous: StyleSpecification | undefined,
  next: StyleSpecification,
): StyleSpecification => {
  const withSprite = absoluteSpriteTransform(previous, next)
  const sources = Object.fromEntries(
    Object.entries(withSprite.sources).map(([id, source]) => [
      id,
      'tiles' in source && source.tiles?.includes(BASEMAP_TILES_URL)
        ? {
            ...source,
            tiles: source.tiles.map((url) => (url === BASEMAP_TILES_URL ? PREVIEW_TILES_URL : url)),
          }
        : source,
    ]),
  )
  return { ...withSprite, sources }
}

/**
 * Swap a map's style by URL, with the sprite fix applied. Every style change
 * goes through here rather than `map.setStyle` directly, so no call site can
 * forget the transform and reload a blank basemap.
 */
export function setMapStyle(map: Map, styleUrl: string, options: MapStyleOptions = {}): void {
  map.setStyle(styleUrl, {
    transformStyle: options.previewTiles ? previewTilesTransform : absoluteSpriteTransform,
  })
}

/**
 * The bundled basemaps: dark (`fiord`), light (`osm-light`, in OpenStreetMap's
 * default colours), night (`night`, near-black) and green camo (`green-camo`,
 * neutral greys), all drawn
 * from the local PMTiles archives. They are the same map (same sources, same
 * layers in the same order, same layer ids) with only their paint differing,
 * so a palette change is a repaint and every layer-id-driven control keeps
 * working. All but dark are generated from it by the `build_*_basemap.py`
 * scripts in `frontend/scripts/`.
 */
const BASEMAP_STYLES: Record<MapTheme, string> = {
  dark: '/assets/fiord.json',
  light: '/assets/osm-light.json',
  night: '/assets/night.json',
  'green-camo': '/assets/green-camo.json',
}

/** The basemap style a map should be showing for the given theme. */
export function basemapStyleUrl(theme: MapTheme): string {
  return BASEMAP_STYLES[theme]
}

/** True for a request that never reached a server (no network): MapLibre
 *  reports those as an AJAXError with HTTP status 0. */
function isNetworkUnreachable(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { status?: unknown }).status === 0 &&
    typeof (error as { url?: unknown }).url === 'string'
  )
}

/**
 * Stop MapLibre printing an error for every map tile it can't fetch because
 * Sentinel itself can't be reached. Without an `error` listener MapLibre logs
 * each failure to the console, and a map left open while Sentinel restarts, or
 * while the device is off the network, fails dozens of tiles a second. Every
 * other map error (a broken style, a server answering 500) is still logged.
 */
export function ignoreOfflineTileErrors(map: Map): void {
  map.on('error', (event: { error?: unknown }) => {
    if (isNetworkUnreachable(event.error)) return
    console.error(event.error)
  })
}
