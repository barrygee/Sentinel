import type { MapTheme } from '@sentinel/shell-api/stores/theme'

/**
 * Theme lookups for map overlays.
 *
 * Overlay colours live in class-based `IControl`s rather than in CSS, so they
 * cannot pick the theme up from a stylesheet. They read the
 * `<html data-map-theme>` attribute the theme store publishes instead of
 * taking a store in their constructor: a control is free to read it from
 * `initLayers`, which is exactly when it is needed, and every map re-runs
 * `initLayers` after a palette change reloads the basemap.
 *
 * `data-map-theme`, not `data-theme`: the interface and the map have separate
 * controls, and an overlay's ink has to answer to the ground it is drawn on,
 * not to the panels around it.
 */

/**
 * The basemap palette currently loaded, for overlays whose ink differs per
 * map rather than just dark vs bright. Anything unrecognised reads as dark,
 * the default palette.
 */
export function currentMapTheme(): MapTheme {
  const published = document.documentElement.dataset.mapTheme
  return published === 'light' || published === 'night' || published === 'green-camo'
    ? published
    : 'dark'
}

/**
 * Whether the basemap currently loaded is the bright one (LIGHT: cream land,
 * blue sea). Overlays only care about this much: dark ground or bright ground.
 * NIGHT and GREEN CAMO are dark ground, so overlays keep their dark-map ink there.
 */
export function isBrightBasemap(): boolean {
  return currentMapTheme() === 'light'
}

/** GREEN CAMO's sage accent; `--accent` in its palette (template.css). */
const GREEN_CAMO_ACCENT = '#8db39c'
const BRAND_LIME = '#c8ff00'

/**
 * The theme's accent, for drawing that can't read the `--accent` CSS variable
 * (a MapLibre paint, a canvas sprite, a WebGL colour). Everything in the page
 * uses the variable. NIGHT keeps the lime: its red layer recolours it.
 */
export function themeAccentColor(): string {
  return currentMapTheme() === 'green-camo' ? GREEN_CAMO_ACCENT : BRAND_LIME
}

/**
 * Ink for overlay geometry drawn in the accent on a dark basemap.
 *
 * Lime reads as a highlight against near-black, but it is one of the weakest
 * colours against anything pale — on the light basemap the same lines all but
 * disappear among the map's own greens and yellows. Black is the bright
 * basemap's equivalent highlight, and keeps the geometry the subject of the
 * map rather than the basemap beneath it.
 */
export function overlayAccentColor(): string {
  return isBrightBasemap() ? '#000000' : themeAccentColor()
}
