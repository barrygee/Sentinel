import type { GeoJSONSource, Map as MapLibreGlMap } from 'maplibre-gl'
import {
  loadGlobalSet,
  unwrapRing,
  worldShiftsFor,
  type NaturalEarthSet,
} from '@sentinel/map-kit/natural-earth/naturalEarth'

/**
 * A world outline drawn under a MapLibre basemap from the bundled Natural
 * Earth data, so a map still shows the continents and countries before any map
 * tiles have been downloaded.
 *
 * The layers sit just above the basemap's `background` and below all of its
 * tile layers. Wherever downloaded tiles exist, their land and sea fills paint
 * over the outline completely; wherever they don't (a fresh install, or past
 * the edge of a downloaded area), the outline shows through instead.
 *
 * Its colours are read from the basemap style that is loaded (its sea, land,
 * coastline and country-border paint), so it matches every theme without a
 * palette of its own and follows any change to the bundled styles.
 */

const SEA_SOURCE = 'world-outline-sea'
const LAND_SOURCE = 'world-outline-land'
const COAST_SOURCE = 'world-outline-coast'
const BORDERS_SOURCE = 'world-outline-borders'
const SEA_LAYER = 'world-outline-sea-fill'
const LAND_LAYER = 'world-outline-land-fill'
const COAST_LAYER = 'world-outline-coast-line'
const BORDERS_LAYER = 'world-outline-borders-line'

/** The world as far north and south as Web Mercator draws it. */
const MERCATOR_LATITUDE_LIMIT = 85.05112877980659

/** Basemap layers the outline borrows its colours from, by id. */
const BASEMAP_SEA_LAYER = 'water'
const BASEMAP_LAND_LAYER = 'earth'
const BASEMAP_COAST_LAYER = 'coastline'
const BASEMAP_BORDER_LAYER = 'boundary_country_z0-4'

/** Used only if a style lacks the layer a colour is borrowed from. */
const FALLBACK_COLOURS = {
  sea: '#38435C',
  land: '#45516E',
  coast: 'hsla(220, 20%, 50%, 0.3)',
  border: 'hsla(195, 47%, 62%, 0.3)',
}

/** The outline as GeoJSON: land polygons and country-border lines. */
export interface WorldOutlineGeoJson {
  land: GeoJSON.FeatureCollection
  borders: GeoJSON.FeatureCollection
}

function toPositions(flat: number[], shift: number): GeoJSON.Position[] {
  const positions: GeoJSON.Position[] = []
  for (let index = 0; index < flat.length; index += 2) {
    positions.push([flat[index]! + shift, flat[index + 1]!])
  }
  return positions
}

/**
 * Clips a closed ring to one side of a meridian (Sutherland–Hodgman): keeps
 * the part where `keep(lon)` holds, adding a point wherever an edge crosses
 * `meridian`.
 */
function clipRingToMeridian(
  ring: GeoJSON.Position[],
  meridian: number,
  keep: (lon: number) => boolean,
): GeoJSON.Position[] {
  const clipped: GeoJSON.Position[] = []
  for (let index = 0; index < ring.length; index++) {
    const current = ring[index]!
    const previous = ring[(index + ring.length - 1) % ring.length]!
    const currentInside = keep(current[0]!)
    const previousInside = keep(previous[0]!)
    if (currentInside !== previousInside) {
      const fraction = (meridian - previous[0]!) / (current[0]! - previous[0]!)
      clipped.push([meridian, previous[1]! + fraction * (current[1]! - previous[1]!)])
    }
    if (currentInside) clipped.push(current)
  }
  return clipped
}

/**
 * Clips a ring to the one copy of the world the map draws (-180..180), so
 * MapLibre is never handed geometry past the date line: wrapping that itself
 * leaves stray slivers across the map.
 */
function clipRingToWorld(ring: GeoJSON.Position[]): GeoJSON.Position[] {
  const westClipped = clipRingToMeridian(ring, -180, (lon) => lon >= -180)
  return clipRingToMeridian(westClipped, 180, (lon) => lon <= 180)
}

/**
 * Converts a decoded Natural Earth set to GeoJSON for MapLibre.
 *
 * Each land polygon's rings are unwrapped across the date line, then drawn at
 * each ±360° shift that lands part of them on the map, clipped to -180..180.
 * MapLibre sorts a polygon's rings into outlines and holes by their winding,
 * which Natural Earth keeps consistent.
 */
export function naturalEarthToGeoJson(set: NaturalEarthSet): WorldOutlineGeoJson {
  const landFeatures: GeoJSON.Feature[] = []
  for (const polygon of set.land) {
    const unwrappedRings = polygon.rings.map(unwrapRing)
    const minLon = Math.min(...unwrappedRings.map((ring) => ring.minLon))
    const maxLon = Math.max(...unwrappedRings.map((ring) => ring.maxLon))
    for (const shift of worldShiftsFor(minLon, maxLon)) {
      const rings = unwrappedRings
        .map((ring) => clipRingToWorld(toPositions(ring.coordinates, shift)))
        // A ring clipped down to under three corners has no area left to fill.
        .filter((ring) => ring.length >= 3)
        // GeoJSON rings repeat their first corner at the end.
        .map((ring) => [...ring, ring[0]!])
      if (rings.length === 0) continue
      landFeatures.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: rings },
      })
    }
  }
  // Borders are open lines and never cross ±180, so they need no unwrapping.
  const borderFeatures: GeoJSON.Feature[] = set.borders.flatMap((group) =>
    group.rings.map((ring) => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: toPositions(Array.from(ring), 0) },
    })),
  )
  return {
    land: { type: 'FeatureCollection', features: landFeatures },
    borders: { type: 'FeatureCollection', features: borderFeatures },
  }
}

/** True for an edge running along the date line, where a polygon was cut. */
function isDateLineEdge(start: GeoJSON.Position, end: GeoJSON.Position): boolean {
  return Math.abs(start[0]!) === 180 && start[0] === end[0]
}

/**
 * The land's edges as lines, leaving out those made by cutting it at the date
 * line: on a map that repeats the world, they would draw a false coast down
 * the middle of eastern Russia.
 */
function coastLinesOf(land: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection {
  const coordinates: GeoJSON.Position[][] = []
  for (const { geometry } of land.features) {
    if (geometry.type !== 'Polygon') continue
    for (const ring of geometry.coordinates) {
      let line: GeoJSON.Position[] = []
      ring.forEach((position, index) => {
        const previous = ring[index - 1]
        if (previous && isDateLineEdge(previous, position)) {
          if (line.length > 1) coordinates.push(line)
          line = []
        }
        line.push(position)
      })
      if (line.length > 1) coordinates.push(line)
    }
  }
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates } },
    ],
  }
}

const WORLD_SEA: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-180, -MERCATOR_LATITUDE_LIMIT],
            [180, -MERCATOR_LATITUDE_LIMIT],
            [180, MERCATOR_LATITUDE_LIMIT],
            [-180, MERCATOR_LATITUDE_LIMIT],
            [-180, -MERCATOR_LATITUDE_LIMIT],
          ],
        ],
      },
    },
  ],
}

// Decoded once per page load and shared by every map that draws the outline.
let geoJsonPromise: Promise<WorldOutlineGeoJson> | null = null

/** The world outline's GeoJSON; a failed load is forgotten so the next call retries. */
export function loadWorldOutline(): Promise<WorldOutlineGeoJson> {
  geoJsonPromise ??= loadGlobalSet()
    .then(naturalEarthToGeoJson)
    .catch((error: unknown) => {
      geoJsonPromise = null
      throw error
    })
  return geoJsonPromise
}

/** A plain colour from a basemap layer's paint, or the fallback when it isn't one. */
function basemapColour(
  map: MapLibreGlMap,
  layerId: string,
  property: 'fill-color' | 'line-color',
  fallback: string,
): string {
  if (!map.getLayer(layerId)) return fallback
  const value: unknown = map.getPaintProperty(layerId, property)
  return typeof value === 'string' ? value : fallback
}

/**
 * The first of the basemap's tile layers, which the outline is inserted
 * beneath: whatever follows the style's `background` layer.
 */
function firstLayerAboveBackground(map: MapLibreGlMap): string | undefined {
  const layers = map.getStyle().layers
  const backgroundIndex = layers.findIndex((layer) => layer.type === 'background')
  return layers[backgroundIndex + 1]?.id
}

function setOrAddSource(map: MapLibreGlMap, id: string, data: GeoJSON.FeatureCollection): void {
  const existing = map.getSource(id) as GeoJSONSource | undefined
  if (existing) existing.setData(data)
  else map.addSource(id, { type: 'geojson', data })
}

/**
 * Adds the world outline under the map's basemap tile layers. Call it again
 * after every style swap (a theme change replaces the whole style, outline
 * included); a second call on the same style changes nothing.
 */
export function addWorldOutlineLayers(map: MapLibreGlMap, outline: WorldOutlineGeoJson): void {
  if (map.getLayer(SEA_LAYER)) return
  const beforeId = firstLayerAboveBackground(map)
  setOrAddSource(map, SEA_SOURCE, WORLD_SEA)
  setOrAddSource(map, LAND_SOURCE, outline.land)
  setOrAddSource(map, COAST_SOURCE, coastLinesOf(outline.land))
  setOrAddSource(map, BORDERS_SOURCE, outline.borders)
  map.addLayer(
    {
      id: SEA_LAYER,
      type: 'fill',
      source: SEA_SOURCE,
      paint: {
        'fill-color': basemapColour(map, BASEMAP_SEA_LAYER, 'fill-color', FALLBACK_COLOURS.sea),
        'fill-antialias': false,
      },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: LAND_LAYER,
      type: 'fill',
      source: LAND_SOURCE,
      paint: {
        'fill-color': basemapColour(map, BASEMAP_LAND_LAYER, 'fill-color', FALLBACK_COLOURS.land),
      },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: COAST_LAYER,
      type: 'line',
      source: COAST_SOURCE,
      paint: {
        'line-color': basemapColour(map, BASEMAP_COAST_LAYER, 'line-color', FALLBACK_COLOURS.coast),
        'line-width': 1,
      },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: BORDERS_LAYER,
      type: 'line',
      source: BORDERS_SOURCE,
      paint: {
        'line-color': basemapColour(
          map,
          BASEMAP_BORDER_LAYER,
          'line-color',
          FALLBACK_COLOURS.border,
        ),
        'line-width': 1,
        'line-dasharray': [2, 2],
      },
    },
    beforeId,
  )
}
