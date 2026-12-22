import type { Map as MapLibreGlMap } from 'maplibre-gl'
import {
  addWorldOutlineLayers,
  loadWorldOutline,
  type WorldOutlineGeoJson,
} from '@sentinel/map-kit/natural-earth/worldOutline'

/** Keeps the bundled world outline under a map's basemap across style swaps. */
export interface WorldOutlineLayer {
  /** Fetch the outline, drawing it as soon as both it and a style are loaded. */
  load: () => void
  /** Draw the outline on the style that has just loaded. Call on every style load. */
  onStyleLoaded: () => void
  /** Hold off drawing: the current style is about to be replaced. */
  onStyleReplaced: () => void
}

/**
 * Draws the bundled Natural Earth outline beneath a map's downloaded tiles, so
 * the land outside a downloaded area still shows. Nothing is requested from
 * the internet: the data ships with the app.
 *
 * @param getMap The live map, or null once it has been released.
 */
export function useWorldOutline(getMap: () => MapLibreGlMap | null): WorldOutlineLayer {
  let outline: WorldOutlineGeoJson | null = null
  // The outline can arrive mid style swap, when MapLibre refuses new layers.
  let styleReady = false

  function draw(): void {
    const map = getMap()
    if (!map || !outline || !styleReady) return
    addWorldOutlineLayers(map, outline)
  }

  return {
    load() {
      loadWorldOutline()
        .then((loadedOutline) => {
          outline = loadedOutline
          draw()
        })
        // Without it the map just shows downloaded tiles; nothing to tell the user.
        .catch((error: unknown) => console.warn('World outline unavailable:', error))
    },
    onStyleLoaded() {
      styleReady = true
      draw()
    },
    onStyleReplaced() {
      styleReady = false
    },
  }
}
