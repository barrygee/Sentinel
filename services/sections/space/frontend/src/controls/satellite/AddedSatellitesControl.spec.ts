import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as maplibregl from 'maplibre-gl'
import type { MapSatellite } from '../../composables/useMapSatellites'

// The sprite touches <canvas>; the basemap's brightness is set per test.
vi.mock('./satelliteSprites', () => ({
  createSatelliteIcon: () =>
    ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }) as unknown as ImageData,
}))
const theme = vi.hoisted(() => ({ bright: false }))
vi.mock('@sentinel/map-kit/utils/mapTheme', () => ({
  isBrightBasemap: () => theme.bright,
}))

import {
  ADDED_ICON_LAYER,
  ADDED_LABEL_LAYER,
  ADDED_SATELLITES_SOURCE,
  ADDED_TRACK_SOURCE,
  AddedSatellitesControl,
} from './AddedSatellitesControl'

const TRACK_LAYERS = [
  'space-added-track-orbit0',
  'space-added-track-orbit1',
  'space-added-track-orbit2',
  'space-added-track-orbit3',
]

interface AddedLayer {
  id: string
  layout?: Record<string, unknown>
  paint?: Record<string, unknown>
}

/** A MapLibre map that records sources, layers, images and layer-scoped listeners. */
function fakeMap(options: { styleLoaded?: boolean } = {}) {
  const sources = new Map<string, GeoJSON.GeoJSON>()
  const layers = new Map<string, { layer: AddedLayer; beforeId: string | undefined }>()
  const images = new Set<string>()
  const listeners: Array<{ event: string; layer: string; fn: (event?: unknown) => void }> = []
  const styleHandlers: Array<() => void> = []
  const visibility = new Map<string, string>()
  const canvasStyle = { cursor: '' }
  const map = {
    isStyleLoaded: vi.fn(() => options.styleLoaded ?? true),
    once: vi.fn((event: string, fn: () => void) => {
      if (event === 'style.load') styleHandlers.push(fn)
    }),
    on: vi.fn((event: string, layer: string, fn: (event?: unknown) => void) => {
      listeners.push({ event, layer, fn })
    }),
    off: vi.fn((event: string, layer: string, fn: (event?: unknown) => void) => {
      const index = listeners.findIndex(
        (each) => each.event === event && each.layer === layer && each.fn === fn,
      )
      if (index >= 0) listeners.splice(index, 1)
    }),
    getLayer: vi.fn((id: string) => (layers.has(id) ? { id } : undefined)),
    addLayer: vi.fn((layer: AddedLayer, beforeId?: string) => {
      layers.set(layer.id, { layer, beforeId })
    }),
    removeLayer: vi.fn((id: string) => layers.delete(id)),
    getSource: vi.fn((id: string) =>
      sources.has(id)
        ? { setData: vi.fn((data: GeoJSON.GeoJSON) => sources.set(id, data)) }
        : undefined,
    ),
    addSource: vi.fn((id: string, source: { data: GeoJSON.GeoJSON }) =>
      sources.set(id, source.data),
    ),
    removeSource: vi.fn((id: string) => sources.delete(id)),
    hasImage: vi.fn((id: string) => images.has(id)),
    addImage: vi.fn((id: string) => images.add(id)),
    removeImage: vi.fn((id: string) => images.delete(id)),
    setLayoutProperty: vi.fn((id: string, _property: string, value: string) =>
      visibility.set(id, value),
    ),
    getCanvas: vi.fn(() => ({ style: canvasStyle })),
  }
  const fire = (event: string, layer: string, payload?: unknown): void => {
    for (const each of [...listeners]) {
      if (each.event === event && each.layer === layer) each.fn(payload)
    }
  }
  return {
    map,
    asMap: map as unknown as maplibregl.Map,
    sources,
    layers,
    images,
    listeners,
    styleHandlers,
    visibility,
    canvasStyle,
    fire,
  }
}

type FakeMap = ReturnType<typeof fakeMap>

function satellite(overrides: Partial<MapSatellite> = {}): MapSatellite {
  return {
    noradId: '48274',
    name: 'CSS',
    lat: 10,
    lon: 20,
    altKm: 390,
    velocityKms: 7.7,
    orbits: [],
    path: null,
    active: false,
    groundTrack: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[0, 0]] },
          properties: { track: 'orbit1' },
        },
      ],
    },
    trackDeg: 45,
    ...overrides,
  }
}

const selected = satellite({ noradId: '25544', name: 'ISS', active: true })
const css = satellite()
const so50 = satellite({ noradId: '27607', name: 'SO-50', lat: -5, lon: 30, trackDeg: null })

const callbacks = { onHover: vi.fn(), onSelect: vi.fn() }
let current: { control: AddedSatellitesControl; map: FakeMap } | null = null

function mounted(options: { styleLoaded?: boolean } = {}) {
  const map = fakeMap(options)
  const control = new AddedSatellitesControl(callbacks)
  control.onAdd(map.asMap)
  current = { control, map }
  return current
}

const points = (map: FakeMap) =>
  map.sources.get(ADDED_SATELLITES_SOURCE) as GeoJSON.FeatureCollection
const track = (map: FakeMap) => map.sources.get(ADDED_TRACK_SOURCE) as GeoJSON.FeatureCollection
const trackVisibility = (map: FakeMap) => TRACK_LAYERS.map((id) => map.visibility.get(id))
const layerEvent = (noradId?: string, name?: string) => ({
  features: noradId ? [{ properties: { noradId, name } }] : [],
})

beforeEach(() => {
  theme.bright = false
  vi.clearAllMocks()
})

afterEach(() => {
  current = null
})

describe('AddedSatellitesControl', () => {
  it('has no visible button: the side rail drives the map', () => {
    const { control } = mounted()
    expect(control.buttonLabel).toBe('')
    expect(control.buttonTitle).toBe('Added satellites')
    expect(control.button.parentElement?.hidden).toBe(true)
    expect(() => control.handleClickPublic()).not.toThrow()
  })

  it('builds its sprite, sources and layers on a loaded style', () => {
    const { map } = mounted()
    expect(map.images.has('space-added-satellite-sprite')).toBe(true)
    expect(points(map).features).toEqual([])
    expect(track(map).features).toEqual([])
    expect([...map.layers.keys()]).toEqual([...TRACK_LAYERS, ADDED_ICON_LAYER, ADDED_LABEL_LAYER])
    // Only the previous orbit is dotted.
    expect(map.layers.get(TRACK_LAYERS[0]!)!.layer.paint).toHaveProperty('line-dasharray')
    expect(map.layers.get(TRACK_LAYERS[1]!)!.layer.paint).not.toHaveProperty('line-dasharray')
  })

  it('waits for the style to load before building its layers', () => {
    const { map } = mounted({ styleLoaded: false })
    expect(map.layers.size).toBe(0)
    map.styleHandlers.forEach((handler) => handler())
    expect(map.layers.has(ADDED_ICON_LAYER)).toBe(true)
  })

  it('draws in white on the dark basemap and near-black on the light one', () => {
    const dark = mounted().map
    expect(dark.layers.get(ADDED_LABEL_LAYER)!.layer.paint!['text-color']).toBe('#ffffff')
    expect(dark.layers.get(TRACK_LAYERS[1]!)!.layer.paint!['line-color']).toBe('#ffffff')
    theme.bright = true
    const light = mounted().map
    expect(light.layers.get(ADDED_LABEL_LAYER)!.layer.paint!['text-color']).toBe('#10131d')
    expect(light.layers.get(TRACK_LAYERS[1]!)!.layer.paint!['line-color']).toBe('#10131d')
  })

  it('goes in beneath the selected satellite’s track when it is there', () => {
    const { control, map } = mounted()
    expect(map.layers.get(ADDED_ICON_LAYER)!.beforeId).toBeUndefined()
    map.layers.set('iss-track-orbit0', { layer: { id: 'iss-track-orbit0' }, beforeId: undefined })
    control.initLayers()
    for (const id of [...TRACK_LAYERS, ADDED_ICON_LAYER, ADDED_LABEL_LAYER]) {
      expect(map.layers.get(id)!.beforeId).toBe('iss-track-orbit0')
    }
  })

  it('rebuilds cleanly after a basemap reload and redraws what it had', () => {
    const { control, map } = mounted()
    control.update([selected, css], null, true)
    control.initLayers()
    expect(map.map.removeLayer).toHaveBeenCalledWith(ADDED_ICON_LAYER)
    expect(map.map.removeSource).toHaveBeenCalledWith(ADDED_SATELLITES_SOURCE)
    expect(map.map.removeImage).toHaveBeenCalledWith('space-added-satellite-sprite')
    expect(points(map).features).toHaveLength(1)
  })

  it('draws a marker for each added satellite but not the selected one', () => {
    const { control, map } = mounted()
    control.update([selected, css, so50], '25544', true)
    expect(points(map).features).toEqual([
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [20, 10] },
        properties: { noradId: '48274', name: 'CSS', trackDeg: 45 },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [30, -5] },
        // No heading in the reply: the marker points north.
        properties: { noradId: '27607', name: 'SO-50', trackDeg: 0 },
      },
    ])
  })

  it('draws no track while the selected satellite owns it, or nobody does', () => {
    const { control, map } = mounted()
    control.update([selected, css], '25544', true)
    expect(track(map).features).toEqual([])
    expect(trackVisibility(map)).toEqual(['none', 'none', 'none', 'none'])
    control.update([selected, css], null, true)
    expect(track(map).features).toEqual([])
    expect(trackVisibility(map)).toEqual(['none', 'none', 'none', 'none'])
  })

  it('draws an added satellite’s track while it owns the track', () => {
    const { control, map } = mounted()
    control.update([selected, css, so50], '48274', true)
    expect(track(map)).toBe(css.groundTrack)
    expect(trackVisibility(map)).toEqual(['visible', 'visible', 'visible', 'visible'])
  })

  it('hides the added track while the GROUND TRACK switch is off', () => {
    const { control, map } = mounted()
    control.update([selected, css], '48274', false)
    expect(trackVisibility(map)).toEqual(['none', 'none', 'none', 'none'])
  })

  it('ignores an update before its map or sources exist', () => {
    const control = new AddedSatellitesControl(callbacks)
    expect(() => control.update([css], '48274', true)).not.toThrow()
    const { control: loading, map } = mounted({ styleLoaded: false })
    loading.update([css], '48274', true)
    expect(map.map.setLayoutProperty).not.toHaveBeenCalled()
  })

  describe('pointer', () => {
    it('reports a hovered satellite once, with a pointer cursor', () => {
      const { map } = mounted()
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('48274'))
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('48274'))
      expect(callbacks.onHover).toHaveBeenCalledTimes(1)
      expect(callbacks.onHover).toHaveBeenCalledWith('48274')
      expect(map.canvasStyle.cursor).toBe('pointer')
    })

    it('reports moving straight from one satellite to another', () => {
      const { map } = mounted()
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('48274'))
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('27607'))
      expect(callbacks.onHover.mock.calls).toEqual([['48274'], ['27607']])
    })

    it('ignores a move with no satellite under it', () => {
      const { map } = mounted()
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent())
      map.fire('mousemove', ADDED_ICON_LAYER, {})
      expect(callbacks.onHover).not.toHaveBeenCalled()
    })

    it('reports null on leaving, and resets the cursor', () => {
      const { map } = mounted()
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('48274'))
      map.fire('mouseleave', ADDED_ICON_LAYER)
      expect(callbacks.onHover).toHaveBeenLastCalledWith(null)
      expect(map.canvasStyle.cursor).toBe('')
    })

    it('says nothing on leaving when nothing was hovered', () => {
      const { map } = mounted()
      map.fire('mouseleave', ADDED_ICON_LAYER)
      expect(callbacks.onHover).not.toHaveBeenCalled()
    })

    it('selects a clicked satellite by id and name', () => {
      const { map } = mounted()
      map.fire('click', ADDED_ICON_LAYER, layerEvent('48274', 'CSS'))
      expect(callbacks.onSelect).toHaveBeenCalledWith('48274', 'CSS')
    })

    it('falls back to the id when a clicked satellite has no name', () => {
      const { map } = mounted()
      map.fire('click', ADDED_ICON_LAYER, layerEvent('48274'))
      expect(callbacks.onSelect).toHaveBeenCalledWith('48274', '48274')
    })

    it('ignores a click with no satellite under it', () => {
      const { map } = mounted()
      map.fire('click', ADDED_ICON_LAYER, layerEvent())
      map.fire('click', ADDED_ICON_LAYER, {})
      expect(callbacks.onSelect).not.toHaveBeenCalled()
    })
  })

  describe('removal', () => {
    it('stops listening and clears a hover it reported', () => {
      const { control, map } = mounted()
      map.fire('mousemove', ADDED_ICON_LAYER, layerEvent('48274'))
      control.onRemove()
      expect(callbacks.onHover).toHaveBeenLastCalledWith(null)
      expect(map.listeners).toEqual([])
    })

    it('reports nothing on removal when nothing was hovered', () => {
      const { control } = mounted()
      control.onRemove()
      expect(callbacks.onHover).not.toHaveBeenCalled()
    })
  })
})
