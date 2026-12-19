import { describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreGlMap } from 'maplibre-gl'
import {
  addCountyBoundaryLayer,
  COUNTY_BOUNDARY_LAYER,
  setCountyBoundaryVisibility,
  strengthenBoundaryLines,
  withMinimumAlpha,
} from './boundaryLines'

interface FakeLayer {
  id: string
  type: string
  minzoom?: number
  filter?: unknown
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
}

/** Just enough of a MapLibre map to hold a style's layers in order. */
function fakeMap(layers: FakeLayer[]) {
  return {
    layers,
    getStyle: () => ({ layers: layers.map((layer) => ({ ...layer })) }),
    getLayer: (id: string) => layers.find((layer) => layer.id === id),
    addLayer: vi.fn((layer: FakeLayer, beforeId?: string) => {
      const index = beforeId ? layers.findIndex((existing) => existing.id === beforeId) : -1
      if (index === -1) layers.push(layer)
      else layers.splice(index, 0, layer)
    }),
    getPaintProperty: (id: string, property: string) =>
      layers.find((layer) => layer.id === id)?.paint?.[property],
    setPaintProperty: vi.fn((id: string, property: string, value: unknown) => {
      const layer = layers.find((existing) => existing.id === id)!
      layer.paint = { ...layer.paint, [property]: value }
    }),
    setLayoutProperty: vi.fn((id: string, property: string, value: unknown) => {
      const layer = layers.find((existing) => existing.id === id)!
      layer.layout = { ...layer.layout, [property]: value }
    }),
  }
}

function asMap(map: ReturnType<typeof fakeMap>): MapLibreGlMap {
  return map as unknown as MapLibreGlMap
}

const STATE_LINE: FakeLayer = {
  id: 'boundary_state',
  type: 'line',
  filter: ['==', ['coalesce', ['get', 'kind_detail'], ['get', 'admin_level']], 4],
  paint: { 'line-color': 'hsla(195,47%,62%,0.12)', 'line-dasharray': [2, 2] },
}

function styleLayers(): FakeLayer[] {
  return [
    { id: 'background', type: 'background' },
    { ...STATE_LINE },
    {
      id: 'boundary_country_z0-4',
      type: 'line',
      paint: { 'line-color': 'hsla(195,47%,62%,0.12)' },
    },
    { id: 'place_city', type: 'symbol' },
  ]
}

describe('addCountyBoundaryLayer', () => {
  it('adds a county line just above the state line, styled like it', () => {
    const map = fakeMap(styleLayers())
    addCountyBoundaryLayer(asMap(map))

    expect(map.layers.map((layer) => layer.id)).toEqual([
      'background',
      'boundary_state',
      COUNTY_BOUNDARY_LAYER,
      'boundary_country_z0-4',
      'place_city',
    ])
    const county = map.layers[2]!
    expect(county.paint).toEqual(STATE_LINE.paint)
    expect(county.minzoom).toBe(6)
  })

  it('matches counties by kind, or by admin level 6 in older archives', () => {
    const map = fakeMap(styleLayers())
    addCountyBoundaryLayer(asMap(map))
    expect(map.layers[2]!.filter).toEqual([
      'any',
      ['==', ['get', 'kind'], 'county'],
      ['==', ['get', 'admin_level'], 6],
    ])
  })

  it('goes on top when the state line is the last layer', () => {
    const map = fakeMap([{ id: 'background', type: 'background' }, { ...STATE_LINE }])
    addCountyBoundaryLayer(asMap(map))
    expect(map.layers.map((layer) => layer.id)).toEqual([
      'background',
      'boundary_state',
      COUNTY_BOUNDARY_LAYER,
    ])
  })

  it('does nothing on a style with no state line', () => {
    const map = fakeMap([{ id: 'background', type: 'background' }])
    addCountyBoundaryLayer(asMap(map))
    expect(map.addLayer).not.toHaveBeenCalled()
  })

  it('does nothing when the state layer is not a line', () => {
    const map = fakeMap([{ id: 'boundary_state', type: 'fill' }])
    addCountyBoundaryLayer(asMap(map))
    expect(map.addLayer).not.toHaveBeenCalled()
  })

  it('does nothing when the county line is already there', () => {
    const map = fakeMap(styleLayers())
    addCountyBoundaryLayer(asMap(map))
    addCountyBoundaryLayer(asMap(map))
    expect(map.addLayer).toHaveBeenCalledTimes(1)
  })
})

describe('setCountyBoundaryVisibility', () => {
  it('shows and hides the county line', () => {
    const map = fakeMap(styleLayers())
    addCountyBoundaryLayer(asMap(map))

    setCountyBoundaryVisibility(asMap(map), false)
    expect(map.getLayer(COUNTY_BOUNDARY_LAYER)?.layout?.visibility).toBe('none')
    setCountyBoundaryVisibility(asMap(map), true)
    expect(map.getLayer(COUNTY_BOUNDARY_LAYER)?.layout?.visibility).toBe('visible')
  })

  it('does nothing on a map without the county line', () => {
    const map = fakeMap(styleLayers())
    setCountyBoundaryVisibility(asMap(map), false)
    expect(map.setLayoutProperty).not.toHaveBeenCalled()
  })
})

describe('withMinimumAlpha', () => {
  it('raises a faint hsla colour to the minimum, keeping its hue', () => {
    expect(withMinimumAlpha('hsla(195,47%,62%,0.12)', 0.45)).toBe('hsla(195,47%,62%,0.45)')
  })

  it('reads an hsla colour written with spaces', () => {
    expect(withMinimumAlpha('hsla(0, 0%, 29.8%, 0.12)', 0.45)).toBe('hsla(0,0%,29.8%,0.45)')
  })

  it('leaves a colour already at or above the minimum alone', () => {
    expect(withMinimumAlpha('hsla(195,47%,62%,0.45)', 0.45)).toBe('hsla(195,47%,62%,0.45)')
    expect(withMinimumAlpha('hsla(195,47%,62%,0.8)', 0.45)).toBe('hsla(195,47%,62%,0.8)')
  })

  it.each(['#8d618b', 'rgb(1,2,3)', 'hsl(195,47%,62%)'])(
    'leaves %s (no alpha of its own) alone',
    (colour) => {
      expect(withMinimumAlpha(colour, 0.45)).toBe(colour)
    },
  )
})

describe('strengthenBoundaryLines', () => {
  it('raises the alpha of every boundary line, county included', () => {
    const map = fakeMap(styleLayers())
    addCountyBoundaryLayer(asMap(map))
    strengthenBoundaryLines(asMap(map))

    for (const id of ['boundary_state', COUNTY_BOUNDARY_LAYER, 'boundary_country_z0-4']) {
      expect(map.getPaintProperty(id, 'line-color')).toBe('hsla(195,47%,62%,0.45)')
    }
  })

  it('skips layers the style lacks and colours that are expressions', () => {
    const map = fakeMap([
      { id: 'boundary_state', type: 'line', paint: { 'line-color': ['get', 'colour'] } },
    ])
    strengthenBoundaryLines(asMap(map))
    expect(map.setPaintProperty).not.toHaveBeenCalled()
  })

  it('leaves a solid boundary colour (the light map) as it is', () => {
    const map = fakeMap([
      { id: 'boundary_state', type: 'line', paint: { 'line-color': '#8d618b' } },
    ])
    strengthenBoundaryLines(asMap(map))
    expect(map.getPaintProperty('boundary_state', 'line-color')).toBe('#8d618b')
  })
})
