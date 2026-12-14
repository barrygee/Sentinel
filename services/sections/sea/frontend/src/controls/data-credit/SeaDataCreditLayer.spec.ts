import { describe, it, expect, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useSeaStore, type SeaVessel } from '../../stores/sea'
import { creditSourceId, SeaDataCreditLayer } from './SeaDataCreditLayer'
import { SEA_DATA_CREDITS } from './seaDataCredits'

/**
 * The layer that puts the ship-data credits on MapLibre's credit line: one
 * empty source per credit, carrying its `attribution`, whose layer is visible
 * only while ships from that source are on the map and Sea is online.
 */

interface FakeLayer {
  id: string
  source: string
  layout: { visibility: string }
}

/** Just enough of a MapLibre map: sources and layers by id, and visibility. */
function fakeMap() {
  const sources = new Map<string, Record<string, unknown>>()
  const layers = new Map<string, FakeLayer>()
  return {
    sources,
    layers,
    getSource: (id: string) => sources.get(id),
    addSource: (id: string, spec: Record<string, unknown>) => void sources.set(id, spec),
    getLayer: (id: string) => layers.get(id),
    addLayer: (layer: FakeLayer) => void layers.set(layer.id, layer),
    setLayoutProperty: (id: string, _name: string, value: string) => {
      layers.get(id)!.layout.visibility = value
    },
    /** Drop everything, as a style reload does. */
    reloadStyle: () => {
      sources.clear()
      layers.clear()
    },
  }
}

function vessel(mmsi: string, source: string | null | undefined): SeaVessel {
  return {
    mmsi,
    name: `MMSI ${mmsi}`,
    imo: '',
    callsign: '',
    type: '',
    typeLabel: '',
    family: 'other',
    destination: '',
    lat: 50.8,
    lon: -1.1,
    sog: null,
    cog: null,
    heading: null,
    navStatus: null,
    source,
    lastPositionMs: 0,
    lastPositionUtc: '',
  }
}

describe('SeaDataCreditLayer', () => {
  let store: ReturnType<typeof useSeaStore>
  let map: ReturnType<typeof fakeMap>

  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    store = useSeaStore()
    map = fakeMap()
  })

  function shownIds(): string[] {
    return Object.values(SEA_DATA_CREDITS)
      .filter((credit) => map.layers.get(creditSourceId(credit))?.layout.visibility === 'visible')
      .map((credit) => credit.id)
  }

  function create(): SeaDataCreditLayer {
    return new SeaDataCreditLayer(map as never, store)
  }

  it('adds one empty source per credit, carrying its attribution, each with one layer', () => {
    create()
    for (const credit of Object.values(SEA_DATA_CREDITS)) {
      const id = creditSourceId(credit)
      expect(map.sources.get(id)).toEqual({
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        attribution: credit.attribution,
      })
      expect(map.layers.get(id)).toMatchObject({ id, type: 'circle', source: id })
    }
  })

  it('shows nothing before any ship arrives', () => {
    create()
    expect(shownIds()).toEqual([])
  })

  it('shows the credits of the ships on screen online, and follows them as they change', async () => {
    store.vessels = [vessel('1', 'aishub'), vessel('2', 'udp:ab')]
    create()
    expect(shownIds()).toEqual(['aishub', 'volunteers'])

    store.vessels = [vessel('3', 'digitraffic')]
    await nextTick()
    expect(shownIds()).toEqual(['digitraffic'])

    store.vessels = []
    await nextTick()
    expect(shownIds()).toEqual([])
  })

  it('shows no credit off grid, even for ships that came from Open Waters', async () => {
    store.vessels = [vessel('1', 'aishub')]
    create()
    expect(shownIds()).toEqual(['aishub'])

    store.feed = { ...store.feed, mode: 'offgrid' }
    await nextTick()
    expect(shownIds()).toEqual([])
  })

  it("shows no credit for the radio's own ships", () => {
    store.vessels = [vessel('1', 'sdr'), vessel('2', null)]
    create()
    expect(shownIds()).toEqual([])
  })

  it('hides the credits while the vessels layer is off', async () => {
    store.vessels = [vessel('1', 'kystverket')]
    create()
    store.setOverlay('vessels', false)
    await nextTick()
    expect(shownIds()).toEqual([])

    store.setOverlay('vessels', true)
    await nextTick()
    expect(shownIds()).toEqual(['kystverket'])
  })

  it('re-adds its sources after a style reload, with the credits shown before it', () => {
    store.vessels = [vessel('1', 'barentswatch')]
    const layer = create()
    map.reloadStyle()

    layer.initLayers()

    expect(map.sources.size).toBe(Object.keys(SEA_DATA_CREDITS).length)
    expect(shownIds()).toEqual(['barentswatch'])
  })

  it('adds nothing twice when its sources are still there', () => {
    store.vessels = [vessel('1', 'aishub')]
    const layer = create()
    const firstSource = map.sources.get(creditSourceId(SEA_DATA_CREDITS.aishub))
    const firstLayer = map.layers.get(creditSourceId(SEA_DATA_CREDITS.aishub))

    layer.initLayers()

    expect(map.sources.get(creditSourceId(SEA_DATA_CREDITS.aishub))).toBe(firstSource)
    expect(map.layers.get(creditSourceId(SEA_DATA_CREDITS.aishub))).toBe(firstLayer)
    expect(shownIds()).toEqual(['aishub'])
  })

  it('leaves a missing layer alone when the credits change', async () => {
    const layer = create()
    map.reloadStyle()
    store.vessels = [vessel('1', 'aishub')]
    await nextTick()
    expect(map.layers.size).toBe(0)

    layer.initLayers()
    expect(shownIds()).toEqual(['aishub'])
  })

  it('stops following the store once removed, and can be removed twice', async () => {
    const layer = create()
    layer.remove()
    layer.remove()
    store.vessels = [vessel('1', 'aishub')]
    await nextTick()
    expect(shownIds()).toEqual([])
  })
})
