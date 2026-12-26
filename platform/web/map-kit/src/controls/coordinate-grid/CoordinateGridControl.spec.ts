import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreGlMap } from 'maplibre-gl'
import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'
import { CoordinateGridControl } from './CoordinateGridControl'

const PREFIX = 'test-grid'
const LINES = `${PREFIX}-lines`
const LABELS = `${PREFIX}-labels`
const OWN_CELL = `${PREFIX}-own-cell`
const OWN_CELL_FILL = `${PREFIX}-own-cell-fill`
const DIM = `${PREFIX}-dim`

interface FakeLayer {
  id: string
  type?: string
  source?: string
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
    styleDataHandlers: [] as (() => void)[],
    canvasStyle: { filter: '' },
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
      if (event === 'styledata') state.styleDataHandlers.push(handler)
    }),
    off: vi.fn((event: string, handler: () => void) => {
      if (event === 'moveend') {
        state.moveEndHandlers = state.moveEndHandlers.filter((candidate) => candidate !== handler)
      }
      if (event === 'styledata') {
        state.styleDataHandlers = state.styleDataHandlers.filter(
          (candidate) => candidate !== handler,
        )
      }
    }),
    getCanvas: () => ({ style: state.canvasStyle }),
    getStyle: () => ({ layers: [...state.layers.values()].map((layer) => ({ id: layer.id })) }),
    moveLayer: (id: string) => {
      const layer = state.layers.get(id)
      if (!layer) return
      state.layers.delete(id)
      state.layers.set(id, layer)
    },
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

/** The cell references last drawn as labels. */
function drawnReferences(map: FakeMap): string[] {
  return lastData(map, LABELS).features.map(
    (feature) => (feature.properties as { reference: string }).reference,
  )
}

function addedControl(
  options: { visible?: boolean; mapOptions?: Parameters<typeof makeFakeMap>[0] } = {},
) {
  const control = new CoordinateGridControl(PREFIX)
  if (options.visible ?? true) control.setGridSystem(maidenheadGridSystem)
  const map = makeFakeMap(options.mapOptions)
  control.onAdd(asMap(map))
  return { control, map }
}

afterEach(() => {
  vi.restoreAllMocks()
  delete document.documentElement.dataset.mapTheme
})

describe('CoordinateGridControl', () => {
  describe('switch', () => {
    it('shows every grid layer together for a grid, and hides them for none', () => {
      const { control, map } = addedControl({ visible: false })
      expect(map._state.visibility[LINES]).toBe('none')

      control.setGridSystem(maidenheadGridSystem)
      for (const id of [OWN_CELL_FILL, LINES, LABELS, OWN_CELL]) {
        expect(map._state.visibility[id]).toBe('visible')
      }

      control.setGridSystem(null)
      for (const id of [OWN_CELL_FILL, LINES, LABELS, OWN_CELL]) {
        expect(map._state.visibility[id]).toBe('none')
      }
    })

    it('lights its fallback button while a grid shows, and turns the grid off from it', () => {
      const { control, map } = addedControl()
      expect(control.button.style.opacity).toBe('1')
      expect(control.button.getAttribute('aria-label')).toBe('Turn off the coordinate grid')
      expect(control.button.textContent).toBe('#')
      control.handleClickPublic()
      expect(control.button.style.opacity).toBe('0.3')
      expect(map._state.visibility[LINES]).toBe('none')
    })
  })

  describe('drawing', () => {
    it('labels the squares in view at a country zoom', () => {
      const { map } = addedControl()
      expect(drawnReferences(map)).toEqual(['IO91', 'JO01'])
      expect(lastData(map, LINES).features.length).toBeGreaterThan(0)
    })

    it('labels fields when zoomed out to the world', () => {
      const { map } = addedControl({ mapOptions: { zoom: 2 } })
      expect(drawnReferences(map)).toEqual(['IO', 'JO'])
    })

    it('rebuilds for the new view when the map stops moving', () => {
      const { map } = addedControl()
      map._state.bounds = { west: -0.75, south: 51.5, east: -0.7, north: 51.52 }
      map._state.zoom = 11
      map._state.moveEndHandlers.forEach((handler) => handler())
      expect(drawnReferences(map)).toContain('IO91pm')
    })

    it('builds nothing while the grid is off, and catches up when switched on', () => {
      const { control, map } = addedControl({ visible: false })
      expect(map._state.sources.get(LABELS)!.setData).not.toHaveBeenCalled()

      map._state.moveEndHandlers.forEach((handler) => handler())
      expect(map._state.sources.get(LABELS)!.setData).not.toHaveBeenCalled()

      control.setGridSystem(maidenheadGridSystem)
      expect(drawnReferences(map)).toEqual(['IO91', 'JO01'])
    })

    it('waits for the style when it is not loaded yet', () => {
      const { map } = addedControl({ mapOptions: { styleLoaded: false } })
      expect(map._state.layers.size).toBe(0)
      map._state.styleLoadHandlers.forEach((handler) => handler())
      // The square's fill sits under the grid; its outline on top.
      expect([...map._state.layers.keys()]).toEqual([DIM, OWN_CELL_FILL, LINES, LABELS, OWN_CELL])
    })

    it('ignores moves and grid changes that arrive before its layers exist', () => {
      const { control, map } = addedControl({ mapOptions: { styleLoaded: false } })
      expect(() => {
        map._state.moveEndHandlers.forEach((handler) => handler())
        control.setGridSystem(null)
        control.setGridSystem(maidenheadGridSystem)
      }).not.toThrow()
      expect(map._state.sources.size).toBe(0)
      // The choice is kept, so the layers come up showing it.
      map._state.styleLoadHandlers.forEach((handler) => handler())
      expect(map._state.visibility[LINES]).toBe('visible')
    })

    it('replaces its own layers and sources when re-run after a style swap', () => {
      const { control, map } = addedControl()
      control.initLayers()
      // The fill layer goes before the source it reads.
      expect(map._state.removedLayers).toEqual([OWN_CELL_FILL, OWN_CELL, LABELS, LINES])
      expect(map._state.removedSources).toEqual([OWN_CELL, LABELS, LINES])
      // The dim layer stays where it was; the grid is rebuilt above it.
      expect([...map._state.layers.keys()]).toEqual([DIM, OWN_CELL_FILL, LINES, LABELS, OWN_CELL])
      expect(map._state.visibility[LINES]).toBe('visible')
    })

    it('draws thin black lines and labels like the A2A tracks', () => {
      const { control, map } = addedControl()
      for (const [theme, labelColor] of [
        ['dark', '#ffffff'],
        // White can't be read against LIGHT's pale land and sea.
        ['light', '#000000'],
      ]) {
        document.documentElement.dataset.mapTheme = theme
        control.initLayers()
        const lines = map._state.layers.get(LINES)!.paint!
        expect(lines['line-color']).toBe('rgb(0, 0, 0)')
        expect(lines['line-width']).toBe(1)
        expect(lines['line-dasharray']).toEqual([0, 3])
        expect(lines['line-opacity']).toEqual(['case', ['get', 'major'], 0.75, 0.4])
        const labels = map._state.layers.get(LABELS)!
        expect(labels.paint!['text-color']).toBe(labelColor)
        // No halo, like the A2A labels.
        expect(labels.paint!['text-halo-width']).toBeUndefined()
        expect(labels.paint!['text-halo-color']).toBeUndefined()
        // The A2A labels' type: Barlow Condensed (a bundled glyph font), 11px, 0.08em.
        expect(labels.layout!['text-font']).toEqual(['Barlow Condensed Medium'])
        expect(labels.layout!['text-size']).toBe(11)
        expect(labels.layout!['text-letter-spacing']).toBe(0.08)
      }
    })

    it('draws the lines deep red and heavier on the NIGHT map, where black would vanish', () => {
      const { control, map } = addedControl()
      document.documentElement.dataset.mapTheme = 'night'
      control.initLayers()
      const lines = map._state.layers.get(LINES)!.paint!
      // A grey: the page's night filters turn it that deep a red.
      expect(lines['line-color']).toBe('rgb(150, 150, 150)')
      // 1px deep-red dots are too faint on near-black: wider and stronger, same dots.
      expect(lines['line-width']).toBe(2)
      expect(lines['line-dasharray']).toEqual([0, 3])
      expect(lines['line-opacity']).toEqual(['case', ['get', 'major'], 1, 0.8])
    })

    it('draws the lines in sage on the MINT map', () => {
      const { control, map } = addedControl()
      document.documentElement.dataset.mapTheme = 'mint'
      control.initLayers()
      expect(map._state.layers.get(LINES)!.paint!['line-color']).toBe('rgb(141, 179, 156)')
    })

    it("draws the operator's square like an A2A track: black border, see-through black fill", () => {
      const { control, map } = addedControl()
      // Black in every mode, NIGHT included: the active square stays as it is.
      for (const theme of ['dark', 'light', 'night', 'mint']) {
        document.documentElement.dataset.mapTheme = theme
        control.initLayers()
        const outline = map._state.layers.get(OWN_CELL)!
        expect(outline.type).toBe('line')
        expect(outline.paint!['line-color']).toBe('rgba(0, 0, 0, 0.75)')
        expect(outline.paint!['line-width']).toBe(1)
        const fill = map._state.layers.get(OWN_CELL_FILL)!
        expect(fill.type).toBe('fill')
        // Shares the square's data, so the fill and border always match.
        expect(fill.source).toBe(OWN_CELL)
        expect(fill.paint!['fill-color']).toBe('rgba(0, 0, 0, 0.22)')
      }
    })
  })

  describe("operator's square", () => {
    it('outlines the square holding the position at the drawn precision', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { reference: string }).reference).toBe('IO91')
    })

    it('follows the grid when the map zooms to a finer level', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      map._state.zoom = 11
      map._state.bounds = { west: -0.75, south: 51.5, east: -0.7, north: 51.52 }
      map._state.moveEndHandlers.forEach((handler) => handler())
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { reference: string }).reference).toBe('IO91pm')
    })

    it('matches a coarser level when the view is too crowded for the zoom', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      // Subsquare zoom over a window far too wide for subsquares.
      map._state.zoom = 11
      map._state.bounds = { west: -11, south: 49, east: 3, north: 61 }
      map._state.moveEndHandlers.forEach((handler) => handler())
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { reference: string }).reference).toBe('IO91')
    })

    it('draws no outline where the grid does not cover the position', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      control.setGridSystem({ ...maidenheadGridSystem, cellPolygonForPosition: () => null })
      expect(lastData(map, OWN_CELL).features).toEqual([])
    })

    it('clears the outline when the position is lost', () => {
      const { control, map } = addedControl()
      control.setUserPosition([-0.72, 51.52])
      control.setUserPosition(null)
      expect(lastData(map, OWN_CELL).features).toEqual([])
    })

    it('remembers a position set before the control is on a map', () => {
      const control = new CoordinateGridControl(PREFIX)
      control.setGridSystem(maidenheadGridSystem)
      expect(() => control.setUserPosition([-0.72, 51.52])).not.toThrow()
      const map = makeFakeMap()
      control.onAdd(asMap(map))
      const [cell] = lastData(map, OWN_CELL).features
      expect((cell!.properties as { reference: string }).reference).toBe('IO91')
    })
  })

  describe('keeping the locators bright', () => {
    /** Fire `styledata`, as MapLibre does after any layer change. */
    const fireStyleData = (map: FakeMap) =>
      [...map._state.styleDataHandlers].forEach((handler) => handler())

    it('dims the dark map with a layer beneath the grid instead of the canvas filter', () => {
      const { map } = addedControl()
      const dim = map._state.layers.get(DIM)!
      expect(dim.type).toBe('background')
      expect(dim.paint).toEqual({ 'background-color': '#000000', 'background-opacity': 0.35 })
      expect(map._state.visibility[DIM]).toBe('visible')
      expect(map._state.canvasStyle.filter).toBe('none')
      // Beneath every grid layer, so the locators are drawn at full white.
      expect([...map._state.layers.keys()][0]).toBe(DIM)
    })

    it('leaves the light map undimmed', () => {
      document.documentElement.dataset.mapTheme = 'light'
      const { map } = addedControl()
      expect(map._state.visibility[DIM]).toBe('none')
      // An empty inline filter hands the canvas back to the stylesheet (no dimming when light).
      expect(map._state.canvasStyle.filter).toBe('')
    })

    it('dims even while the grid is switched off, so the basemap looks the same', () => {
      const { map } = addedControl({ visible: false })
      expect(map._state.visibility[LINES]).toBe('none')
      expect(map._state.visibility[DIM]).toBe('visible')
      expect(map._state.canvasStyle.filter).toBe('none')
    })

    it('raises the dim layer and grid above a layer another control adds on top', () => {
      const { map } = addedControl()
      map.addLayer({ id: 'another-overlay' })
      fireStyleData(map)
      expect([...map._state.layers.keys()]).toEqual([
        'another-overlay',
        DIM,
        OWN_CELL_FILL,
        LINES,
        LABELS,
        OWN_CELL,
      ])
    })

    it('keeps the layers named undimmed between the dimming and the grid, in order', () => {
      const map = makeFakeMap()
      const control = new CoordinateGridControl('test-grid', [
        'subject-low',
        'subject-top',
        'absent',
      ])
      control.onAdd(asMap(map))
      for (const id of ['subject-top', 'another-overlay', 'subject-low']) map.addLayer({ id })
      fireStyleData(map)
      expect([...map._state.layers.keys()]).toEqual([
        'another-overlay',
        DIM,
        'subject-low',
        'subject-top',
        OWN_CELL_FILL,
        LINES,
        LABELS,
        OWN_CELL,
      ])
    })

    it('stops once the grid is back on top, so its own moves do not loop', () => {
      const { map } = addedControl()
      map.addLayer({ id: 'another-overlay' })
      const moveLayer = vi.spyOn(map, 'moveLayer')
      fireStyleData(map)
      expect(moveLayer).toHaveBeenCalledTimes(5)
      // The moves fire styledata again; with the grid on top it changes nothing.
      fireStyleData(map)
      expect(moveLayer).toHaveBeenCalledTimes(5)
    })

    it('raises the grid alone when the dim layer has gone', () => {
      const { map } = addedControl()
      map.removeLayer(DIM)
      map.addLayer({ id: 'another-overlay' })
      fireStyleData(map)
      expect([...map._state.layers.keys()]).toEqual([
        'another-overlay',
        OWN_CELL_FILL,
        LINES,
        LABELS,
        OWN_CELL,
      ])
    })

    it('never lifts the dim layer over the map while the grid layers are missing', () => {
      const { map } = addedControl()
      for (const id of [OWN_CELL_FILL, LINES, LABELS, OWN_CELL]) map.removeLayer(id)
      map.addLayer({ id: 'another-overlay' })
      fireStyleData(map)
      // Raised alone, the dim layer would darken everything, that overlay included.
      expect([...map._state.layers.keys()]).toEqual([DIM, 'another-overlay'])
    })

    it('leaves the map alone before its layers exist or a style is ready', () => {
      const { map } = addedControl({ mapOptions: { styleLoaded: false } })
      const moveLayer = vi.spyOn(map, 'moveLayer')
      map.addLayer({ id: 'basemap-water' })
      fireStyleData(map)
      // No style at all yet: MapLibre's getStyle() can return nothing.
      vi.spyOn(map, 'getStyle').mockReturnValue(undefined as never)
      fireStyleData(map)
      expect(moveLayer).not.toHaveBeenCalled()
    })
  })

  describe('removal', () => {
    it('stops listening for moves and ignores later calls', () => {
      const { control, map } = addedControl()
      control.onRemove()
      expect(map._state.moveEndHandlers).toHaveLength(0)
      expect(() => {
        control.setUserPosition([0, 0])
        control.setGridSystem(maidenheadGridSystem)
        control.initLayers()
      }).not.toThrow()
    })

    it('hands the dimming back to the canvas filter and stops re-raising the grid', () => {
      const { control, map } = addedControl()
      const [styleDataHandler] = map._state.styleDataHandlers
      control.onRemove()
      expect(map._state.canvasStyle.filter).toBe('')
      expect(map._state.visibility[DIM]).toBe('none')
      expect(map._state.styleDataHandlers).toHaveLength(0)
      // A styledata already queued when it was removed does nothing.
      const moveLayer = vi.spyOn(map, 'moveLayer')
      map.addLayer({ id: 'another-overlay' })
      expect(() => styleDataHandler!()).not.toThrow()
      expect(moveLayer).not.toHaveBeenCalled()
    })

    it('can be removed twice', () => {
      const { control } = addedControl()
      control.onRemove()
      expect(() => control.onRemove()).not.toThrow()
    })
  })
})
