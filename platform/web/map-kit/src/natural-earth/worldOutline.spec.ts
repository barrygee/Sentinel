import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreGlMap } from 'maplibre-gl'
import { encodeNaturalEarth } from '../testing/naturalEarthEncoding'
import { decodeNaturalEarthSet } from './naturalEarth'
import {
  addWorldOutlineLayers,
  naturalEarthToGeoJson,
  type WorldOutlineGeoJson,
} from './worldOutline'

afterEach(() => {
  vi.unstubAllGlobals()
})

interface FakeLayer {
  id: string
  type: string
  source?: string
  paint?: Record<string, unknown>
}

/** Just enough of a MapLibre map to hold a style's layers and sources in order. */
function fakeMap(layers: FakeLayer[]) {
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>()
  const map = {
    layers,
    sources,
    getStyle: () => ({ layers: layers.map((layer) => ({ ...layer })) }),
    getLayer: (id: string) => layers.find((layer) => layer.id === id),
    getSource: (id: string) => sources.get(id),
    addSource: vi.fn((id: string, _source: { data: GeoJSON.FeatureCollection }) =>
      sources.set(id, { setData: vi.fn() }),
    ),
    addLayer: vi.fn((layer: FakeLayer, beforeId?: string) => {
      const index = beforeId ? layers.findIndex((existing) => existing.id === beforeId) : -1
      if (index === -1) layers.push(layer)
      else layers.splice(index, 0, layer)
    }),
    getPaintProperty: (id: string, property: string) =>
      layers.find((layer) => layer.id === id)?.paint?.[property],
  }
  return map
}

function asMap(map: ReturnType<typeof fakeMap>): MapLibreGlMap {
  return map as unknown as MapLibreGlMap
}

const BUNDLED_STYLE_LAYERS: FakeLayer[] = [
  { id: 'background', type: 'background' },
  { id: 'earth', type: 'fill', paint: { 'fill-color': '#45516E' } },
  { id: 'coastline', type: 'line', paint: { 'line-color': 'hsla(220, 20%, 50%, 0.3)' } },
  { id: 'water', type: 'fill', paint: { 'fill-color': '#38435C' } },
  {
    id: 'boundary_country_z0-4',
    type: 'line',
    paint: { 'line-color': 'hsla(195,47%,62%,0.12)' },
  },
]

const EMPTY_OUTLINE: WorldOutlineGeoJson = {
  land: { type: 'FeatureCollection', features: [] },
  borders: { type: 'FeatureCollection', features: [] },
}

function polygonsOf(outline: WorldOutlineGeoJson): GeoJSON.Position[][][] {
  return outline.land.features.map((feature) => (feature.geometry as GeoJSON.Polygon).coordinates)
}

describe('naturalEarthToGeoJson', () => {
  it('turns each land polygon into one Polygon with its rings closed', () => {
    const set = decodeNaturalEarthSet(
      encodeNaturalEarth([[0, 0, 10, 0, 10, 10], [2, 2, 4, 2, 4, 4], []], []),
    )
    expect(polygonsOf(naturalEarthToGeoJson(set))).toEqual([
      [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 0],
        ],
        [
          [2, 2],
          [4, 2],
          [4, 4],
          [2, 2],
        ],
      ],
    ])
  })

  it('splits a polygon crossing the date line into a clipped piece on each side', () => {
    const set = decodeNaturalEarthSet(
      encodeNaturalEarth([[170, 0, -170, 0, -170, 10, 170, 10], []], []),
    )
    const pieces = polygonsOf(naturalEarthToGeoJson(set))
    expect(pieces).toHaveLength(2)
    for (const piece of pieces) {
      for (const [lon] of piece[0]!) {
        expect(lon).toBeGreaterThanOrEqual(-180)
        expect(lon).toBeLessThanOrEqual(180)
      }
    }
    // The east piece runs up to 180, the west one from -180.
    expect(pieces[0]![0]!.map(([lon]) => lon)).toContain(180)
    expect(pieces[1]![0]!.map(([lon]) => lon)).toContain(-180)
  })

  it('adds a point where an edge crosses the date line, at the crossing latitude', () => {
    const set = decodeNaturalEarthSet(encodeNaturalEarth([[170, 0, -170, 20, 170, 20], []], []))
    const eastPiece = polygonsOf(naturalEarthToGeoJson(set))[0]![0]!
    expect(eastPiece).toContainEqual([180, 10])
  })

  it('leaves out a polygon with no area left to fill', () => {
    const set = decodeNaturalEarthSet(encodeNaturalEarth([[10, 0, 20, 0], []], []))
    expect(naturalEarthToGeoJson(set).land.features).toEqual([])
  })

  it('turns each border into a LineString', () => {
    const set = decodeNaturalEarthSet(encodeNaturalEarth([], [[0, 0, 5, 5, 6, 6]]))
    expect(naturalEarthToGeoJson(set).borders.features).toEqual([
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [0, 0],
            [5, 5],
            [6, 6],
          ],
        },
      },
    ])
  })
})

describe('loadWorldOutline', () => {
  async function freshModule() {
    vi.resetModules()
    return import('./worldOutline')
  }

  it('downloads and converts once, sharing the result', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => encodeNaturalEarth([[0, 0, 10, 0, 10, 10], []], [[0, 0, 1, 1]]),
    }))
    vi.stubGlobal('fetch', fetchMock)
    const worldOutline = await freshModule()

    const first = await worldOutline.loadWorldOutline()
    const second = await worldOutline.loadWorldOutline()

    expect(second).toBe(first)
    expect(first.land.features).toHaveLength(1)
    expect(first.borders.features).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('forgets a failed load so the next call retries', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => encodeNaturalEarth([], []) })
    vi.stubGlobal('fetch', fetchMock)
    const worldOutline = await freshModule()

    await expect(worldOutline.loadWorldOutline()).rejects.toThrow(/503/)
    await expect(worldOutline.loadWorldOutline()).resolves.toEqual(EMPTY_OUTLINE)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('addWorldOutlineLayers', () => {
  it('inserts sea, land, coast and borders between the background and the tile layers', () => {
    const map = fakeMap(BUNDLED_STYLE_LAYERS.map((layer) => ({ ...layer })))
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    expect(map.layers.map((layer) => layer.id)).toEqual([
      'background',
      'world-outline-sea-fill',
      'world-outline-land-fill',
      'world-outline-coast-line',
      'world-outline-borders-line',
      'earth',
      'coastline',
      'water',
      'boundary_country_z0-4',
    ])
  })

  it('borrows its colours from the basemap style it sits under', () => {
    const map = fakeMap(BUNDLED_STYLE_LAYERS.map((layer) => ({ ...layer })))
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    const paintOf = (id: string) => map.layers.find((layer) => layer.id === id)?.paint
    expect(paintOf('world-outline-sea-fill')?.['fill-color']).toBe('#38435C')
    expect(paintOf('world-outline-land-fill')?.['fill-color']).toBe('#45516E')
    expect(paintOf('world-outline-coast-line')?.['line-color']).toBe('hsla(220, 20%, 50%, 0.3)')
    expect(paintOf('world-outline-borders-line')?.['line-color']).toBe('hsla(195,47%,62%,0.12)')
  })

  it('falls back to its own colours for a missing layer or a non-colour paint value', () => {
    const map = fakeMap([
      { id: 'background', type: 'background' },
      // A data-driven colour (an expression) can't be borrowed as a plain colour.
      { id: 'earth', type: 'fill', paint: { 'fill-color': ['get', 'colour'] } },
    ])
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    const paintOf = (id: string) => map.layers.find((layer) => layer.id === id)?.paint
    expect(paintOf('world-outline-land-fill')?.['fill-color']).toBe('#45516E')
    expect(paintOf('world-outline-sea-fill')?.['fill-color']).toBe('#38435C')
    expect(paintOf('world-outline-coast-line')?.['line-color']).toBe('hsla(220, 20%, 50%, 0.3)')
    expect(paintOf('world-outline-borders-line')?.['line-color']).toBe('hsla(195, 47%, 62%, 0.3)')
  })

  it('goes on top of a style with nothing above its background', () => {
    const map = fakeMap([{ id: 'background', type: 'background' }])
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    expect(map.layers.map((layer) => layer.id)).toEqual([
      'background',
      'world-outline-sea-fill',
      'world-outline-land-fill',
      'world-outline-coast-line',
      'world-outline-borders-line',
    ])
  })

  it('changes nothing when called again on the same style', () => {
    const map = fakeMap(BUNDLED_STYLE_LAYERS.map((layer) => ({ ...layer })))
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    expect(map.addLayer).toHaveBeenCalledTimes(4)
    expect(map.addSource).toHaveBeenCalledTimes(4)
  })

  it('updates sources a style already holds instead of adding them twice', () => {
    const map = fakeMap(BUNDLED_STYLE_LAYERS.map((layer) => ({ ...layer })))
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    // The layers gone but the sources kept, as after removing the layers alone.
    map.layers.splice(1, 4)
    addWorldOutlineLayers(asMap(map), EMPTY_OUTLINE)
    expect(map.addSource).toHaveBeenCalledTimes(4)
    expect(map.sources.get('world-outline-land')?.setData).toHaveBeenCalledWith(EMPTY_OUTLINE.land)
  })

  describe('coast lines', () => {
    /** The coast lines handed to the map for one feature of land. */
    function coastLinesFor(geometry: GeoJSON.Geometry): GeoJSON.Position[][] {
      const map = fakeMap(BUNDLED_STYLE_LAYERS.map((layer) => ({ ...layer })))
      addWorldOutlineLayers(asMap(map), {
        ...EMPTY_OUTLINE,
        land: {
          type: 'FeatureCollection',
          features: [{ type: 'Feature', properties: {}, geometry }],
        },
      })
      const coastLayer = map.layers.find((layer) => layer.id === 'world-outline-coast-line')
      const [, source] = map.addSource.mock.calls.find(([id]) => id === coastLayer?.source)!
      const feature = source.data.features[0]!
      return (feature.geometry as GeoJSON.MultiLineString).coordinates
    }

    it('follows every ring of land away from the date line, holes included', () => {
      const outer = [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 0],
      ]
      const hole = [
        [4, 2],
        [6, 2],
        [6, 4],
        [4, 2],
      ]
      expect(coastLinesFor({ type: 'Polygon', coordinates: [outer, hole] })).toEqual([outer, hole])
    })

    it.each([180, -180])('leaves out the edge where land was cut at %i degrees', (dateLine) => {
      const inland = dateLine * 0.9
      const ring = [
        [inland, 60],
        [dateLine, 60],
        [dateLine, 70],
        [inland, 70],
        [inland, 60],
      ]
      expect(coastLinesFor({ type: 'Polygon', coordinates: [ring] })).toEqual([
        [
          [inland, 60],
          [dateLine, 60],
        ],
        [
          [dateLine, 70],
          [inland, 70],
          [inland, 60],
        ],
      ])
    })

    it('leaves no stray points when a ring starts and ends along the date line', () => {
      const ring = [
        [180, 65],
        [180, 70],
        [170, 70],
        [180, 60],
        [180, 65],
      ]
      expect(coastLinesFor({ type: 'Polygon', coordinates: [ring] })).toEqual([
        [
          [180, 70],
          [170, 70],
          [180, 60],
        ],
      ])
    })

    it('keeps an edge that only touches the date line, and one along another meridian', () => {
      const ring = [
        [180, 60],
        [170, 60],
        [170, 70],
        [180, 60],
      ]
      expect(coastLinesFor({ type: 'Polygon', coordinates: [ring] })).toEqual([ring])
    })

    it('draws no coast for a feature with no area', () => {
      expect(coastLinesFor({ type: 'Point', coordinates: [0, 0] })).toEqual([])
    })
  })
})
