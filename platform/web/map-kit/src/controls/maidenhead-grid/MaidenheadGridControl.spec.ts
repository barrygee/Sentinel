import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreGlMap } from 'maplibre-gl'
import { MaidenheadGridControl } from './MaidenheadGridControl'

const PREFIX = 'test-grid'
const LINES = `${PREFIX}-lines`
const LABELS = `${PREFIX}-labels`
const OWN_CELL = `${PREFIX}-own-cell`
const STORAGE_KEY = 'test_maidenheadGrid'

interface FakeLayer {
  id: string
  layout?: Record<string, unknown>
  paint?: Record<string, unknown>
}

interface FakeSource {
  setData: ReturnType<typeof vi.fn>
}

/** A fake map showing a fixed window at a settable zoom. */
function makeFakeMap({ styleLoaded = true, zoom = 6 } = {}) {
  const state = {
    zoom,
    bounds: { west: -2, south: 51, east: 2, north: 52 },
    moveEndHandlers: [] as (() => void)[],
    styleLoadHandlers: [] as (() => void)[],
    layers: new Map<string, FakeLayer>(),
    sources: new Map<string, FakeSource>(),
    visibility: {} as Record<string, string>,
    removedLayers: [] as string[],
    removedSources: [] as string[],
  }
  const map = {
    isStyleLoaded: () => styleLoaded,
    once: vi.fn((event: string, handler: () => void) => {
      if (event === 'style.load') state.styleLoadHandlers.push(handler)
    }),
    on: vi.fn((event: string, handler: () => void) => {
      if (event === 'moveend') state.moveEndHandlers.push(handler)
    }),
    off: vi.fn((event: string, handler: () => void) => {
      if (event === 'moveend') {
        state.moveEndHandlers = state.moveEndHandlers.filter((candidate) => candidate !== handler)
      }
    }),
    getZoom: () => state.zoom,
    getBounds: () => ({
      getWest: () => state.bounds.west,
      getSouth: () => state.bounds.south,
      getEast: () => state.bounds.east,
      getNorth: () => state.bounds.north,
    }),
    getLayer: (id: string) => state.layers.get(id),
    removeLayer: (id: string) => {
      state.removedLayers.push(id)
      state.layers.delete(id)
    },
    getSource: (id: string) => state.sources.get(id),
    removeSource: (id: string) => {
      state.removedSources.push(id)
      state.sources.delete(id)
    },
    addSource: (id: string) => state.sources.set(id, { setData: vi.fn() }),
    addLayer: (layer: FakeLayer) => {
      state.layers.set(layer.id, layer)
      state.visibility[layer.id] = (layer.layout?.visibility as string) ?? 'visible'
    },
    setLayoutProperty: (id: string, property: string, value: unknown) => {
      if (property === 'visibility') state.visibility[id] = value as string
    },
    _state: state,
  }
  return map
}

type FakeMap = ReturnType<typeof makeFakeMap>
const asMap = (map: FakeMap) => map as unknown as MapLibreGlMap

/** The GeoJSON last pushed into a source. */
function lastData(map: FakeMap, id: string): GeoJSON.FeatureCollection {
  const calls = map._state.sources.get(id)!.setData.mock.calls
  return calls[calls.length - 1]![0] as GeoJSON.FeatureCollection
}

/** The locator labels last drawn. */
function drawnLocators(map: FakeMap): string[] {
  return lastData(map, LABELS).features.map(
    (feature) => (feature.properties as { locator: string }).locator,
  )
}

function addedControl(
  options: { visible?: boolean; mapOptions?: Parameters<typeof makeFakeMap>[0] } = {},
) {
  if (options.visible ?? true) localStorage.setItem(STORAGE_KEY, '1')
  const control = new MaidenheadGridControl(PREFIX, STORAGE_KEY)
  const map = makeFakeMap(options.mapOptions)
  control.onAdd(asMap(map))
  return { control, map }
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  delete document.documentElement.dataset.mapTheme
})

describe('MaidenheadGridControl', () => {
  describe('switch', () => {
    it('starts off with nothing saved', () => {
      const control = new MaidenheadGridControl(PREFIX, STORAGE_KEY)
      expect(control.visible).toBe(false)
    })

    it('starts on when the saved switch says so', () => {
      localStorage.setItem(STORAGE_KEY, '1')
      expect(new MaidenheadGridControl(PREFIX, STORAGE_KEY).visible).toBe(true)
    })

    it('starts off when storage cannot be read', () => {
      vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      expect(new MaidenheadGridControl(PREFIX, STORAGE_KEY).visible).toBe(false)
    })

    it('saves each flip and shows or hides every grid layer together', () => {
      const { control, map } = addedControl({ visible: false })
      expect(map._state.visibility[LINES]).toBe('none')

      control.handleClickPublic()
      expect(control.visible).toBe(true)
      expect(localStorage.getItem(STORAGE_KEY)).toBe('1')
      for (const id of [LINES, LABELS, OWN_CELL]) expect(map._state.visibility[id]).toBe('visible')

      control.handleClickPublic()
      expect(control.visible).toBe(false)
      expect(localStorage.getItem(STORAGE_KEY)).toBe('0')
      for (const id of [LINES, LABELS, OWN_CELL]) expect(map._state.visibility[id]).toBe('none')
    })

    it('keeps the in-memory switch when storage cannot be written', () => {
      const { control } = addedControl({ visible: false })
      vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
        throw new Error('quota')
      })
      expect(() => control.handleClickPublic()).not.toThrow()
      expect(control.visible).toBe(true)
    })

    it('lights its fallback button to match the switch', () => {
      const { control } = addedControl({ visible: false })
      expect(control.button.style.opacity).toBe('0.3')
      control.handleClickPublic()
      expect(control.button.style.opacity).toBe('1')
      expect(control.button.getAttribute('aria-label')).toBe('Toggle Maidenhead grid locator')
      expect(control.button.textContent).toBe('#')
    })
  })

  describe('drawing', () => {
    it('labels the squares in view at a country zoom', () => {
      const { map } = addedControl()
      expect(drawnLocators(map)).toEqual(['IO91', 'JO01'])
      expect(lastData(map, LINES).features.length).toBeGreaterThan(0)
    })

    it('labels fields when zoomed out to the world', () => {
      const { map } = addedControl({ mapOptions: { zoom: 2 } })
      expect(drawnLocators(map)).toEqual(['IO', 'JO'])
    })

    it('rebuilds for the new view when the map stops moving', () => {
      const { map } = addedControl()
      map._state.bounds = { west: -0.75, south: 51.5, east: -0.7, north: 51.52 }
      map._state.zoom = 11
      map._state.moveEndHandlers.forEach((handler) => handler())
      expect(drawnLocators(map)).toContain('IO91pm')
    })

    it('builds nothing while the grid is off, and catches up when switched on', () => {
      const { control, map } = addedControl({ visible: false })
      expect(map._state.sources.get(LABELS)!.setData).not.toHaveBeenCalled()

      map._state.moveEndHandlers.forEach((handler) => handler())
      expect(map._state.sources.get(LABELS)!.setData).not.toHaveBeenCalled()

      control.handleClickPublic()
      expect(drawnLocators(map)).toEqual(['IO91', 'JO01'])
    })

    it('waits for the style when it is not loaded yet', () => {
      const { map } = addedControl({ mapOptions: { styleLoaded: false } })
      expect(map._state.layers.size).toBe(0)
      map._state.styleLoadHandlers.forEach((handler) => handler())
      expect([...map._state.layers.keys()]).toEqual([LINES, LABELS, OWN_CELL])
    })

    it('ignores moves and clicks that arrive before its layers exist', () => {
      const { control, map } = addedControl({ mapOptions: { styleLoaded: false } })
      expect(() => {
        map._state.moveEndHandlers.forEach((handler) => handler())
        control.handleClickPublic()
        control.handleClickPublic()
      }).not.toThrow()
      expect(map._state.sources.size).toBe(0)
      // The switch still flipped, so the layers come up in the chosen state.
      map._state.styleLoadHandlers.forEach((handler) => handler())
      expect(map._state.visibility[LINES]).toBe('visible')
    })

    it('replaces its own layers and sources when re-run after a style swap', () => {
      const { control, map } = addedControl()
      control.initLayers()
      expect(map._state.removedLayers).toEqual([OWN_CELL, LABELS, LINES])
      expect(map._state.removedSources).toEqual([OWN_CELL, LABELS, LINES])
      expect([...map._state.layers.keys()].sort()).toEqual([LABELS, LINES, OWN_CELL].sort())
      expect(map._state.visibility[LINES]).toBe('visible')
    })

    it('draws in soft white on the dark map and dark ink on the light one', () => {
      const { control, map } = addedControl()
      expect(map._state.layers.get(LINES)!.paint!['line-color']).toBe('rgba(255,255,255,0.55)')
      expect(map._state.layers.get(OWN_CELL)!.paint!['line-color']).toBe('#c8ff00')

      document.documentElement.dataset.mapTheme = 'light'
      control.initLayers()
      expect(map._state.layers.get(LINES)!.paint!['line-color']).toBe('rgba(27,29,34,0.6)')
      expect(map._state.layers.get(LABELS)!.paint!['text-color']).toBe('rgba(27,29,34,0.6)')
      expect(map._state.layers.get(OWN_CELL)!.paint!['line-color']).toBe('#000000')
    })
  })

  describe("operator's square", () => {
    it('outlines the square holding the position at the drawn precision', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { locator: string }).locator).toBe('IO91')
    })

    it('follows the grid when the map zooms to a finer level', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      map._state.zoom = 11
      map._state.bounds = { west: -0.75, south: 51.5, east: -0.7, north: 51.52 }
      map._state.moveEndHandlers.forEach((handler) => handler())
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { locator: string }).locator).toBe('IO91pm')
    })

    it('matches a coarser level when the view is too crowded for the zoom', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      // Subsquare zoom over a window far too wide for subsquares.
      map._state.zoom = 11
      map._state.bounds = { west: -11, south: 49, east: 3, north: 61 }
      map._state.moveEndHandlers.forEach((handler) => handler())
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { locator: string }).locator).toBe('IO91')
    })

    it('clears the outline when the position is lost', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      control.setUserPosition(null)
      expect(lastData(map, OWN_CELL).features).toEqual([])
    })

    it('remembers a position set before the control is on a map', () => {
      localStorage.setItem(STORAGE_KEY, '1')
      const control = new MaidenheadGridControl(PREFIX, STORAGE_KEY)
      expect(() => control.setUserPosition([-0.72, 51.52])).not.toThrow()
      const map = makeFakeMap()
      control.onAdd(asMap(map))
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { locator: string }).locator).toBe('IO91')
    })
  })

  describe('removal', () => {
    it('stops listening for moves and ignores later calls', () => {
      const { control, map } = addedControl()
      control.onRemove()
      expect(map._state.moveEndHandlers).toHaveLength(0)
      expect(() => {
        control.handleClickPublic()
        control.setUserPosition([0, 0])
        control.initLayers()
      }).not.toThrow()
    })
  })
})
