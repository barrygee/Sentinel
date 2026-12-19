import type { LineLayerSpecification, Map } from 'maplibre-gl'

/** The county line layer's id. */
export const COUNTY_BOUNDARY_LAYER = 'boundary_county'

/** The bundled styles' state/region line, which the county line copies. */
const STATE_BOUNDARY_LAYER = 'boundary_state'

/** Counties only from here in: further out they crowd the map into a mesh
 *  (the planet tiles themselves carry them from zoom 8). */
const COUNTY_MIN_ZOOM = 6

/**
 * Adds county boundary lines to a map drawing one of the bundled basemap
 * styles, which only draw country and state lines.
 *
 * The line copies the style's own state line (same source, colour, dashes and
 * width, so it suits every theme) and sits just above it. Planet tiles mark
 * counties `kind: county` at whichever admin level the country uses for them
 * (5 for English counties, 6 for US ones); older archives give only
 * `admin_level`, where 6 is a county.
 * Call it after every style load; it changes nothing on a style without a
 * state line, or that already has the county line.
 */
export function addCountyBoundaryLayer(map: Map): void {
  if (map.getLayer(COUNTY_BOUNDARY_LAYER)) return
  // One copy of the layer list: `getStyle()` returns a fresh one on each call.
  const layers = map.getStyle().layers
  const stateIndex = layers.findIndex((layer) => layer.id === STATE_BOUNDARY_LAYER)
  const stateLine = layers[stateIndex]
  if (stateLine?.type !== 'line') return
  const aboveState = layers[stateIndex + 1]?.id
  const countyLine: LineLayerSpecification = {
    ...stateLine,
    id: COUNTY_BOUNDARY_LAYER,
    minzoom: COUNTY_MIN_ZOOM,
    filter: ['any', ['==', ['get', 'kind'], 'county'], ['==', ['get', 'admin_level'], 6]],
  }
  map.addLayer(countyLine, aboveState)
}

/**
 * Shows or hides the county line, which the Borders setting covers too. It is
 * not in `BASEMAP_LAYER_GROUPS.borders`, whose layers every bundled style has.
 */
export function setCountyBoundaryVisibility(map: Map, visible: boolean): void {
  if (!map.getLayer(COUNTY_BOUNDARY_LAYER)) return
  map.setLayoutProperty(COUNTY_BOUNDARY_LAYER, 'visibility', visible ? 'visible' : 'none')
}

/** Every boundary line layer the bundled styles (plus the county line) draw. */
const BOUNDARY_LINE_LAYERS = [
  'boundary_country_z0-4',
  'boundary_country_z5-',
  STATE_BOUNDARY_LAYER,
  COUNTY_BOUNDARY_LAYER,
]

/** The least opacity a boundary line is given by `strengthenBoundaryLines`. */
const MIN_BOUNDARY_ALPHA = 0.45

const HSLA_COLOUR = /^hsla\(([^,]+),([^,]+),([^,]+),\s*([\d.]+)\s*\)$/

/**
 * The colour with its alpha raised to at least `minAlpha`; a colour with no
 * alpha of its own (already solid) or in another notation is returned as is.
 */
export function withMinimumAlpha(colour: string, minAlpha: number): string {
  const match = HSLA_COLOUR.exec(colour.replace(/\s+/g, ''))
  if (!match) return colour
  const [, hue, saturation, lightness, alpha] = match
  if (Number(alpha) >= minAlpha) return colour
  return `hsla(${hue},${saturation},${lightness},${minAlpha})`
}

/**
 * Makes the boundary lines legible on a map where they are the point, such as
 * the Offline Maps area map. The dark and night styles draw them at about 12%
 * opacity so they stay quiet behind live traffic; here their alpha is raised
 * to `MIN_BOUNDARY_ALPHA`, keeping each theme's own hue. Call it after
 * `addCountyBoundaryLayer`, on every style load.
 */
export function strengthenBoundaryLines(map: Map): void {
  for (const layerId of BOUNDARY_LINE_LAYERS) {
    if (!map.getLayer(layerId)) continue
    const colour: unknown = map.getPaintProperty(layerId, 'line-color')
    if (typeof colour !== 'string') continue
    map.setPaintProperty(layerId, 'line-color', withMinimumAlpha(colour, MIN_BOUNDARY_ALPHA))
  }
}
