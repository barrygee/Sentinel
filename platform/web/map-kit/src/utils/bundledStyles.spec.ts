import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { featureFilter, type FilterSpecification } from '@maplibre/maplibre-gl-style-spec'
import { BASEMAP_LAYER_GROUPS } from './basemapLayers'

const STYLE_NAMES = ['fiord', 'osm-light', 'night', 'green-camo']

/** Every vector layer in a Protomaps Basemap v4 archive (`pmtiles show --metadata`). */
const PROTOMAPS_V4_SOURCE_LAYERS = [
  'boundaries',
  'buildings',
  'earth',
  'landcover',
  'landuse',
  'places',
  'pois',
  'roads',
  'water',
]

const LINE = 2
const POLYGON = 3

interface StyleLayer {
  id: string
  type: string
  source?: string
  'source-layer'?: string
  filter?: FilterSpecification
  layout?: { visibility?: string }
}

interface TileFeature {
  sourceLayer: string
  type: typeof LINE | typeof POLYGON
  properties: Record<string, string>
}

function basemapLayers(styleName: string): StyleLayer[] {
  const style = JSON.parse(
    readFileSync(resolve(process.cwd(), `../../../frontend/assets/${styleName}.json`), 'utf8'),
  ) as { layers: StyleLayer[] }
  return style.layers.filter((layer) => layer.source === 'openmaptiles')
}

/** Ids of the visible line and fill layers (not labels) that draw `feature`, in drawing order. */
function layersDrawing(styleName: string, feature: TileFeature): string[] {
  return basemapLayers(styleName)
    .filter((layer) => layer['source-layer'] === feature.sourceLayer)
    .filter((layer) => layer.type !== 'symbol')
    .filter((layer) => layer.layout?.visibility !== 'none')
    .filter((layer) =>
      featureFilter(layer.filter, `${layer.id}.filter`).filter({ zoom: 14 }, feature),
    )
    .map((layer) => layer.id)
}

describe.each(STYLE_NAMES)('the bundled %s style against Protomaps v4 tiles', (styleName) => {
  it('reads only tile layers that exist', () => {
    // MapLibre draws nothing, silently, for a source layer the tiles lack.
    const layers = basemapLayers(styleName)
    expect(layers.length).toBeGreaterThan(0)
    for (const layer of layers) {
      expect(PROTOMAPS_V4_SOURCE_LAYERS, layer.id).toContain(layer['source-layer'])
    }
  })

  it.each([
    ['runway', ['aeroway-runway-casing', 'aeroway-runway']],
    ['taxiway', ['aeroway-taxiway']],
  ])('draws a %s line with its own layers only', (kindDetail, expectedLayerIds) => {
    const feature: TileFeature = {
      sourceLayer: 'roads',
      type: LINE,
      properties: { kind: 'aeroway', kind_detail: kindDetail },
    }
    expect(layersDrawing(styleName, feature)).toEqual(expectedLayerIds)
  })

  it.each(['runway', 'taxiway'])('draws a %s surface area', (kind) => {
    const feature: TileFeature = { sourceLayer: 'landuse', type: POLYGON, properties: { kind } }
    expect(layersDrawing(styleName, feature)).toEqual(['aeroway-area'])
  })

  it('does not draw an ordinary road as a runway or taxiway', () => {
    const feature: TileFeature = {
      sourceLayer: 'roads',
      type: LINE,
      properties: { kind: 'minor_road', kind_detail: 'service' },
    }
    expect(layersDrawing(styleName, feature)).toEqual(['highway_minor'])
  })
})

describe('the Roads toggle', () => {
  it('leaves runways and taxiways on the map', () => {
    expect(BASEMAP_LAYER_GROUPS.roads.filter((layerId) => layerId.startsWith('aeroway'))).toEqual(
      [],
    )
  })
})
