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

/**
 * Swap a map's style by URL, with the sprite fix applied. Every style change
 * goes through here rather than `map.setStyle` directly, so no call site can
 * forget the transform and reload a blank basemap.
 */
export function setMapStyle(map: Map, styleUrl: string): void {
  map.setStyle(styleUrl, { transformStyle: absoluteSpriteTransform })
}

/**
 * The six bundled basemaps: a dark (`fiord`), a light (`osm-light`, in
 * OpenStreetMap's default colours) and a night (`night`, near-black) pair,
 * each with an online build (planet vector tiles) and an offline one (the
 * local PMTiles archives). All six are the same map — same sources, same
 * layers in the same order, same layer ids — with only their paint differing,
 * so a palette change is a repaint and every layer-id-driven control keeps
 * working. The light and night pairs are generated from the dark one by
 * `frontend/scripts/build_light_basemap.py` and `build_night_basemap.py`.
 */
const BASEMAP_STYLES: Record<MapTheme, { online: string; offline: string }> = {
  dark: { online: '/assets/fiord-online.json', offline: '/assets/fiord.json' },
  light: { online: '/assets/osm-light-online.json', offline: '/assets/osm-light.json' },
  night: { online: '/assets/night-online.json', offline: '/assets/night.json' },
}

/** The basemap style a map should be showing for the given connectivity and theme. */
export function basemapStyleUrl(online: boolean, theme: MapTheme): string {
  const pair = BASEMAP_STYLES[theme]
  return online ? pair.online : pair.offline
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
 * there is no internet. Without an `error` listener MapLibre logs each failure
 * to the console, and a map showing the online basemap with no connection
 * (Connectivity Mode set to Online, or the moment before Auto notices the
 * connection has gone) fails dozens of tiles a second. Every other map error
 * (a broken style, a server answering 500) is still logged.
 */
export function ignoreOfflineTileErrors(map: Map): void {
  map.on('error', (event: { error?: unknown }) => {
    if (isNetworkUnreachable(event.error)) return
    console.error(event.error)
  })
}
