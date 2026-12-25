import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type * as maplibregl from 'maplibre-gl'
import { AprsRouteLayers } from './AprsRouteLayers'
import { useCommsStore } from '../../stores/comms'
import { aprsHopFixture, aprsRouteFixture, aprsStationFixture } from '../../testing/aprsFixtures'

const SOURCE = 'comms-aprs-route'

interface FakeLayer {
  id: string
  paint: Record<string, unknown>
}

/** A map holding just sources and layers, refusing duplicates as MapLibre does. */
function makeFakeMap() {
  const layers = new Map<string, FakeLayer>()
  const sources = new Map<string, { data: GeoJSON.FeatureCollection }>()
  const map = {
    getLayer: (id: string) => layers.get(id),
    removeLayer: (id: string) => layers.delete(id),
    addLayer: (layer: FakeLayer) => {
      if (layers.has(layer.id)) throw new Error(`duplicate layer ${layer.id}`)
      layers.set(layer.id, layer)
    },
    getSource: (id: string) => sources.get(id),
    removeSource: (id: string) => {
      if (layers.size > 0) throw new Error('source in use')
      sources.delete(id)
    },
    addSource: (id: string, { data }: { data: GeoJSON.FeatureCollection }) => {
      if (sources.has(id)) throw new Error(`duplicate source ${id}`)
      const source = {
        data,
        setData: (next: GeoJSON.FeatureCollection) => (source.data = next),
      }
      sources.set(id, source)
    },
  }
  return { map: map as unknown as maplibregl.Map, layers, sources }
}

describe('AprsRouteLayers', () => {
  let store: ReturnType<typeof useCommsStore>
  let fake: ReturnType<typeof makeFakeMap>
  let routeLayers: AprsRouteLayers

  const station = aprsStationFixture({
    longitude: -1,
    latitude: 52,
    routes: [aprsRouteFixture(), aprsRouteFixture([aprsHopFixture()])],
  })

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    store = useCommsStore()
    store.setAprsLayerVisible(true)
    store.setAprsReceiverPosition([0, 51])
    store.aprsStations = [station]
    fake = makeFakeMap()
    routeLayers = new AprsRouteLayers(store)
    routeLayers.onAdd(fake.map)
    routeLayers.initLayers()
  })
  afterEach(() => {
    routeLayers.onRemove()
    delete document.documentElement.dataset.mapTheme
  })

  function features(part: 'leg' | 'relay') {
    return fake.sources
      .get(SOURCE)!
      .data.features.filter((feature) => feature.properties?.part === part)
  }
  async function select(callsign: string) {
    store.setSearchExpandedCallsign(callsign)
    await nextTick()
  }

  it('draws nothing until a station is selected', () => {
    expect(fake.sources.get(SOURCE)!.data.features).toEqual([])
  })

  it('draws every copy of the selected station’s latest packet', async () => {
    await select('M0ABC-9')
    expect(features('leg').map((leg) => (leg.geometry as GeoJSON.LineString).coordinates)).toEqual([
      [
        [-1, 52],
        [0, 51],
      ],
      [
        [-1, 52],
        [-0.4, 51.6],
      ],
      [
        [-0.4, 51.6],
        [0, 51],
      ],
    ])
    expect(features('leg').every((leg) => leg.properties!.inferred === false)).toBe(true)
  })

  it('marks an inferred leg, so it is drawn dashed', async () => {
    store.aprsStations = [
      { ...station, routes: [aprsRouteFixture([aprsHopFixture({ gateway: true })])] },
    ]
    await select('M0ABC-9')
    expect(features('leg').map((leg) => leg.properties!.inferred)).toEqual([true, false])
  })

  it('marks a shared digipeater once, naming it only when the map does not already', async () => {
    const viaBoth = aprsRouteFixture([aprsHopFixture(), aprsHopFixture({ callsign: 'MB7UBB' })])
    store.aprsStations = [
      { ...station, routes: [aprsRouteFixture([aprsHopFixture()]), viaBoth] },
      aprsStationFixture({ callsign: 'MB7UBB' }),
    ]
    await select('M0ABC-9')
    expect(features('relay').map((relay) => relay.properties)).toEqual([
      { part: 'relay', callsign: 'MB7UAA', named: true },
      { part: 'relay', callsign: 'MB7UBB', named: false },
    ])
  })

  it('follows the receiver’s position', async () => {
    await select('M0ABC-9')
    store.setAprsReceiverPosition(null)
    await nextTick()
    expect(features('leg')).toHaveLength(1)
  })

  it('clears when the APRS layer is hidden or its type filtered away', async () => {
    await select('M0ABC-9')
    store.setAprsLayerVisible(false)
    await nextTick()
    expect(features('leg')).toEqual([])
    store.setAprsLayerVisible(true)
    await nextTick()
    expect(features('leg')).toHaveLength(3)
    store.setAprsCategory('weather')
    await nextTick()
    expect(features('leg')).toEqual([])
  })

  it('redraws the selection in the new theme’s ink when a style loads', async () => {
    await select('M0ABC-9')
    const lineColor = () => fake.layers.get(`${SOURCE}-line`)!.paint['line-color']
    const casingOpacity = () => fake.layers.get(`${SOURCE}-casing`)!.paint['line-opacity']
    expect(lineColor()).toBe('#ffffff')
    expect(casingOpacity()).toBeGreaterThan(0)
    document.documentElement.dataset.mapTheme = 'light'
    routeLayers.initLayers()
    expect(lineColor()).toBe('#000000')
    expect(features('leg')).toHaveLength(3)
    document.documentElement.dataset.mapTheme = 'night'
    routeLayers.initLayers()
    expect(lineColor()).toBe('#ffffff')
    expect(casingOpacity()).toBe(0)
  })

  it('copes with a selection before the style has loaded', async () => {
    const early = makeFakeMap()
    const earlyLayers = new AprsRouteLayers(store)
    earlyLayers.onAdd(early.map)
    await select('M0ABC-9')
    expect(early.sources.size).toBe(0)
    earlyLayers.initLayers()
    expect(early.sources.get(SOURCE)!.data.features).not.toEqual([])
    earlyLayers.onRemove()
  })

  it('stops following once removed, and removing twice is harmless', async () => {
    routeLayers.onRemove()
    await select('M0ABC-9')
    expect(features('leg')).toEqual([])
    fake.layers.clear()
    routeLayers.initLayers()
    expect(fake.layers.size).toBe(0)
    expect(() => new AprsRouteLayers(store).onRemove()).not.toThrow()
  })
})
