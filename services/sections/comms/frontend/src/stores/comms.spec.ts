import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useCommsStore, isCommsLayer, COMMS_LAYERS, plottedEntries } from './comms'
import { aprsMessageFixture } from '../testing/aprsFixtures'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn().mockResolvedValue(undefined),
}))

const STATION = {
  callsign: 'M0ABC-9',
  latitude: 51.5,
  longitude: -0.1,
  symbol: '/>',
  comment: 'rolling',
  course: 90,
  speed: 30,
  altitude: 120,
  path: 'WIDE1-1',
  raw: 'M0ABC-9>APRS:!x',
  last_heard_ms: 1000,
}

const REPORTS = { weather: null, weather_ms: null, telemetry: null, telemetry_ms: null }

const OBJECT = {
  name: 'FIELDDAY',
  kind: 'object' as const,
  owner: 'G4OBJ',
  latitude: 52,
  longitude: -1,
  symbol: '/E',
  comment: 'Field day',
  course: null,
  speed: null,
  altitude: null,
  path: null,
  raw: 'G4OBJ>APRS:;FIELDDAY *x',
  last_heard_ms: 2000,
}

describe('plottedEntries', () => {
  it('lists stations, then objects named by their callsign with no reports', () => {
    const station = { ...STATION, ...REPORTS, weather: { temperature: 1 } }
    expect(plottedEntries([station], [OBJECT])).toEqual([
      { ...station, kind: 'station', owner: null, routes: [] },
      {
        ...REPORTS,
        routes: [],
        callsign: 'FIELDDAY',
        kind: 'object',
        owner: 'G4OBJ',
        latitude: 52,
        longitude: -1,
        symbol: '/E',
        comment: 'Field day',
        course: null,
        speed: null,
        altitude: null,
        path: null,
        raw: 'G4OBJ>APRS:;FIELDDAY *x',
        last_heard_ms: 2000,
      },
    ])
  })

  it('keeps the routes of stations and objects', () => {
    const route = { path: 'MB7UAA*', hops: [], last_heard_ms: 5 }
    const plotted = plottedEntries(
      [{ ...STATION, ...REPORTS, routes: [route] }],
      [{ ...OBJECT, routes: [route, route] }],
    )
    expect(plotted.map((entry) => entry.routes)).toEqual([[route], [route, route]])
  })

  it('leaves out an object named like a heard station, and a repeated object name', () => {
    const station = { ...STATION, ...REPORTS }
    const clash = { ...OBJECT, name: STATION.callsign }
    const repeat = { ...OBJECT, latitude: 60 }
    const plotted = plottedEntries([station], [clash, OBJECT, repeat])
    expect(plotted.map((entry) => [entry.callsign, entry.kind])).toEqual([
      ['M0ABC-9', 'station'],
      ['FIELDDAY', 'object'],
    ])
    expect(plotted[1]!.latitude).toBe(52)
  })
})

describe('comms store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('starts empty', () => {
    expect(useCommsStore().aprsStations).toEqual([])
  })

  it('fetchAprsStations replaces the list from the snapshot', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [STATION] }) }),
    )
    const store = useCommsStore()
    await store.fetchAprsStations()
    expect(store.aprsStations).toEqual([{ ...STATION, kind: 'station', owner: null, routes: [] }])
  })

  it('fetchAprsStations takes objects and messages from the snapshot', async () => {
    const message = aprsMessageFixture()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ stations: [STATION], objects: [OBJECT], messages: [message] }),
      }),
    )
    const store = useCommsStore()
    await store.fetchAprsStations()
    expect(store.aprsStations.map((entry) => entry.callsign)).toEqual(['M0ABC-9', 'FIELDDAY'])
    expect(store.aprsMessages).toEqual([message])
  })

  it('fetchAprsStations clears messages and objects a snapshot leaves out', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ stations: [], objects: [OBJECT], messages: [aprsMessageFixture()] }),
    })
    vi.stubGlobal('fetch', fetchMock)
    const store = useCommsStore()
    await store.fetchAprsStations()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ stations: [], objects: 'bad', messages: null }),
    })
    await store.fetchAprsStations()
    expect(store.aprsStations).toEqual([])
    expect(store.aprsMessages).toEqual([])
  })

  it('fetchAprsStations ignores a non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
    const store = useCommsStore()
    await store.fetchAprsStations()
    expect(store.aprsStations).toEqual([])
  })

  it('fetchAprsStations ignores a payload without a stations array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ oops: 1 }) }))
    const store = useCommsStore()
    await store.fetchAprsStations()
    expect(store.aprsStations).toEqual([])
  })

  it('fetchAprsStations swallows a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const store = useCommsStore()
    await expect(store.fetchAprsStations()).resolves.toBeUndefined()
    expect(store.aprsStations).toEqual([])
  })

  it('startAprsPolling fetches immediately and then on the interval', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    const store = useCommsStore()
    store.startAprsPolling()
    expect(fetchMock).toHaveBeenCalledTimes(1) // immediate
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetchMock).toHaveBeenCalledTimes(2) // one interval tick
    store.stopAprsPolling()
  })

  it('ref-counts pollers: a second start does not add a second interval', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    const store = useCommsStore()
    store.startAprsPolling()
    store.startAprsPolling() // second consumer — no extra immediate fetch, no 2nd timer
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetchMock).toHaveBeenCalledTimes(2) // still just one tick per interval
    store.stopAprsPolling()
    store.stopAprsPolling()
  })

  it('stops polling only when the last consumer leaves', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    const store = useCommsStore()
    store.startAprsPolling()
    store.startAprsPolling()
    store.stopAprsPolling() // one consumer left; polling continues
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    store.stopAprsPolling() // last consumer left; polling stops
    await vi.advanceTimersByTimeAsync(10000)
    expect(fetchMock).toHaveBeenCalledTimes(2) // no more ticks
  })

  it('stopAprsPolling with no active poller is a safe no-op', () => {
    const store = useCommsStore()
    expect(() => store.stopAprsPolling()).not.toThrow()
  })

  describe('APRS type filter', () => {
    // The choice persists, so no test may leave one behind for the next.
    beforeEach(() => localStorage.removeItem('sentinel_comms_aprsCategory'))
    afterEach(() => localStorage.removeItem('sentinel_comms_aprsCategory'))

    it('shows ALL by default, so every heard entry is shown', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ stations: [STATION], objects: [OBJECT] }),
        }),
      )
      const store = useCommsStore()
      await store.fetchAprsStations()
      expect(store.aprsCategory).toBe('all')
      expect(store.aprsShownStations).toHaveLength(2)
    })

    it('narrows the shown entries to the chosen type, keeping the full list intact', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ stations: [STATION], objects: [OBJECT] }),
        }),
      )
      const store = useCommsStore()
      await store.fetchAprsStations()
      store.setAprsCategory('object')
      expect(store.aprsShownStations.map((entry) => entry.callsign)).toEqual(['FIELDDAY'])
      expect(store.aprsStations).toHaveLength(2)
      store.setAprsCategory('weather')
      expect(store.aprsShownStations).toEqual([])
    })

    it('remembers the chosen type across a reload', () => {
      useCommsStore().setAprsCategory('telemetry')
      setActivePinia(createPinia())
      expect(useCommsStore().aprsCategory).toBe('telemetry')
    })

    it('falls back to ALL for a remembered type that no longer exists', () => {
      localStorage.setItem('sentinel_comms_aprsCategory', JSON.stringify('message'))
      setActivePinia(createPinia())
      expect(useCommsStore().aprsCategory).toBe('all')
    })
  })

  describe('KISS TNC status', () => {
    const KISS = {
      status: 'reconnecting',
      error: 'connection refused',
      server: '192.168.1.20:8001',
      connectedAt: null,
      lastPacketAt: null,
      packets: 0,
      reconnectAttempt: 2,
      nextAttemptAt: 9,
    }

    it('keeps the KISS status the snapshot reports', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [], kiss: KISS }) }),
      )
      const store = useCommsStore()
      await store.fetchAprsStations()
      expect(store.aprsKiss).toEqual(KISS)
    })

    it.each([
      ['missing', undefined],
      ['null', null],
      ['not an object', 'live'],
      ['without a status', { ...KISS, status: 4 }],
    ])('drops a KISS status that is %s', async (_label, kiss) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [], kiss }) }),
      )
      const store = useCommsStore()
      store.aprsKiss = KISS as never
      await store.fetchAprsStations()
      expect(store.aprsKiss).toBeNull()
    })
  })

  describe('APRS retention setting', () => {
    it('defaults to 5 minutes and can be set', () => {
      const store = useCommsStore()
      expect(store.aprsRetentionMinutes).toBe(5)
      store.setAprsRetentionMinutes(30)
      expect(store.aprsRetentionMinutes).toBe(30)
    })
  })

  describe('KISS TNC address setting', () => {
    it('is blank (no TNC) by default and can be set', () => {
      const store = useCommsStore()
      expect(store.aprsKissServer).toBe('')
      store.setAprsKissServer('192.168.1.20:8001')
      expect(store.aprsKissServer).toBe('192.168.1.20:8001')
    })
  })

  describe('APRS channel setting', () => {
    it('defaults to 144.8 MHz (the Europe/UK channel) and can be set', () => {
      const store = useCommsStore()
      expect(store.aprsChannelMhz).toBe(144.8)
      store.setAprsChannelMhz(144.39)
      expect(store.aprsChannelMhz).toBe(144.39)
    })
  })

  describe('default layers', () => {
    it('defaults to the repeater layer, the one layer shown out of the box', () => {
      expect(useCommsStore().defaultLayers).toEqual(['repeaters'])
    })

    it('hydrates the layer list from the comms settings', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ defaultLayers: ['aprs'] }),
        }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual(['aprs'])
    })

    it('narrows a saved list naming several layers to the first in priority order', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ defaultLayers: ['repeaters', 'aprs'] }),
        }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual(['aprs'])
    })

    it('falls back to the repeater layer when a saved list names only unknown layers', async () => {
      // e.g. the removed traffic-cameras layer — the map must not come up blank.
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ defaultLayers: ['trafficCameras', 'nonsense'] }),
        }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual(['repeaters'])
    })

    it.each([
      ['live', 'live'],
      ['everything', 'retained'],
    ])('shows the saved mesh traffic “%s” as %s', async (saved, expected) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ meshTraffic: saved }) }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.meshTraffic).toBe(expected)
    })

    it('adopts the saved mesh label fields: known ones, true or false, over the current ones', async () => {
      const saved = { role: true, name: false, key: 'yes', colour: true }
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ meshLabelFields: saved }) }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.meshLabelFields).toEqual({
        symbol: true,
        name: false,
        role: true,
        heard: false,
        key: false,
        position: false,
      })
    })

    it.each([[undefined], [null], ['name']])(
      'keeps the mesh label fields when %s is saved',
      async (saved) => {
        vi.stubGlobal(
          'fetch',
          vi.fn().mockResolvedValue({ ok: true, json: async () => ({ meshLabelFields: saved }) }),
        )
        const store = useCommsStore()
        const chosen = { ...store.meshLabelFields, heard: true }
        store.setMeshLabelFields(chosen)
        await store.hydrateDefaultLayers()
        expect(store.meshLabelFields).toEqual(chosen)
      },
    )

    it('keeps an explicitly empty saved list empty', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ defaultLayers: [] }) }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual([])
    })

    it('keeps the default on a non-ok response', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual(['repeaters'])
    })

    it('keeps the default when the payload has no layer array', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ other: 1 }) }),
      )
      const store = useCommsStore()
      await store.hydrateDefaultLayers()
      expect(store.defaultLayers).toEqual(['repeaters'])
    })

    it('swallows a network error', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
      const store = useCommsStore()
      await expect(store.hydrateDefaultLayers()).resolves.toBeUndefined()
      expect(store.defaultLayers).toEqual(['repeaters'])
    })
  })

  describe('isCommsLayer', () => {
    it('accepts every known layer id', () => {
      for (const layer of COMMS_LAYERS) expect(isCommsLayer(layer)).toBe(true)
    })

    it('rejects an unknown id and a non-string', () => {
      expect(isCommsLayer('weather')).toBe(false)
      expect(isCommsLayer(undefined)).toBe(false)
      expect(isCommsLayer(3)).toBe(false)
    })
  })

  describe('APRS label fields', () => {
    it('defaults to the icon + callsign, matching the pre-settings map', () => {
      const store = useCommsStore()
      expect(store.aprsLabelFields.callsign).toBe(true)
      expect(store.aprsLabelFields.symbol).toBe(true)
      // The symbol's name is a separate field, off by default.
      expect(store.aprsLabelFields.symbolText).toBe(false)
      expect(store.aprsLabelFields.time).toBe(false)
      expect(store.aprsLabelFields.speed).toBe(false)
      expect(store.aprsLabelFields.comment).toBe(false)
    })

    it('tracks the symbol icon and its text independently', () => {
      const store = useCommsStore()
      store.setAprsLabelFields({ ...store.aprsLabelFields, symbol: false, symbolText: true })
      expect(store.aprsLabelFields.symbol).toBe(false)
      expect(store.aprsLabelFields.symbolText).toBe(true)
    })

    it('replaces the whole map on set', () => {
      const store = useCommsStore()
      store.setAprsLabelFields({ ...store.aprsLabelFields, speed: true, callsign: false })
      expect(store.aprsLabelFields.speed).toBe(true)
      expect(store.aprsLabelFields.callsign).toBe(false)
    })

    it('persists the choice to localStorage', () => {
      const store = useCommsStore()
      store.setAprsLabelFields({ ...store.aprsLabelFields, path: true })
      expect(JSON.parse(localStorage.getItem('aprsLabelFields_v1')!).path).toBe(true)
    })

    it('restores a persisted choice on a fresh store', () => {
      localStorage.setItem('aprsLabelFields_v1', JSON.stringify({ comment: true }))
      setActivePinia(createPinia())
      const store = useCommsStore()
      expect(store.aprsLabelFields.comment).toBe(true)
      // Keys absent from storage fall back to their defaults rather than undefined.
      expect(store.aprsLabelFields.callsign).toBe(true)
    })
  })

  describe('layer visibility', () => {
    it('starts with every layer off, so hydration decides what shows', () => {
      const store = useCommsStore()
      expect(store.aprsLayerVisible).toBe(false)
      expect(store.repeatersLayerVisible).toBe(false)
      expect(store.meshLayerVisible).toBe(false)
      expect(store.activeLayer).toBe(null)
    })

    it('toggles MESH', () => {
      const store = useCommsStore()
      store.setMeshLayerVisible(true)
      expect(store.meshLayerVisible).toBe(true)
      store.setMeshLayerVisible(false)
      expect(store.meshLayerVisible).toBe(false)
    })

    it('toggles APRS, so the map and the side panel list stay in step', () => {
      const store = useCommsStore()
      store.setAprsLayerVisible(true)
      expect(store.aprsLayerVisible).toBe(true)
      store.setAprsLayerVisible(false)
      expect(store.aprsLayerVisible).toBe(false)
    })

    it('toggles repeaters', () => {
      const store = useCommsStore()
      store.setRepeatersLayerVisible(true)
      expect(store.repeatersLayerVisible).toBe(true)
      store.setRepeatersLayerVisible(false)
      expect(store.repeatersLayerVisible).toBe(false)
    })
  })

  describe('selectLayer / activeLayer', () => {
    it('shows exactly the chosen layer and switches the others off', () => {
      const store = useCommsStore()
      store.selectLayer('repeaters')
      expect(store.activeLayer).toBe('repeaters')
      expect(store.aprsLayerVisible).toBe(false)

      store.selectLayer('aprs')
      expect(store.activeLayer).toBe('aprs')
      expect(store.repeatersLayerVisible).toBe(false)

      store.selectLayer('mesh')
      expect(store.activeLayer).toBe('mesh')
      expect(store.meshLayerVisible).toBe(true)
      expect(store.aprsLayerVisible).toBe(false)
      expect(store.repeatersLayerVisible).toBe(false)

      store.selectLayer('repeaters')
      expect(store.meshLayerVisible).toBe(false)
    })

    it('reports MESH first when it is set with another flag, as it is first in FILTER', () => {
      const store = useCommsStore()
      store.setAprsLayerVisible(true)
      store.setMeshLayerVisible(true)
      expect(store.activeLayer).toBe('mesh')
    })

    it('reports APRS first when more than one flag is set directly', () => {
      const store = useCommsStore()
      store.setRepeatersLayerVisible(true)
      expect(store.activeLayer).toBe('repeaters')
      store.setAprsLayerVisible(true)
      expect(store.activeLayer).toBe('aprs')
    })

    it('falls through to repeaters when only that flag is set', () => {
      const store = useCommsStore()
      store.setRepeatersLayerVisible(true)
      expect(store.activeLayer).toBe('repeaters')
    })
  })

  describe('currentDefaultLayers', () => {
    it('lists the one active layer', () => {
      const store = useCommsStore()
      store.selectLayer('aprs')
      expect(store.currentDefaultLayers()).toEqual(['aprs'])
      store.selectLayer('repeaters')
      expect(store.currentDefaultLayers()).toEqual(['repeaters'])
      store.selectLayer('mesh')
      expect(store.currentDefaultLayers()).toEqual(['mesh'])
    })

    it('returns an empty list when every layer is off', () => {
      const store = useCommsStore()
      expect(store.currentDefaultLayers()).toEqual([])
    })
  })

  describe('persistDefaultLayers', () => {
    it('writes the active layer to comms.defaultLayers at once', async () => {
      const store = useCommsStore()
      store.selectLayer('repeaters')
      await store.persistDefaultLayers()
      expect(settingsApi.put).toHaveBeenCalledWith('comms', 'defaultLayers', ['repeaters'])
    })

    it('writes an empty list when no layer is on', async () => {
      const store = useCommsStore()
      await store.persistDefaultLayers()
      expect(settingsApi.put).toHaveBeenCalledWith('comms', 'defaultLayers', [])
    })
  })

  describe('search pane state', () => {
    it('starts with an empty query and no expanded station', () => {
      const store = useCommsStore()
      expect(store.searchQuery).toBe('')
      expect(store.searchExpandedCallsign).toBe('')
    })

    it('records and persists the query', () => {
      const store = useCommsStore()
      store.setSearchQuery('M0ABC')
      expect(store.searchQuery).toBe('M0ABC')
      expect(localStorage.getItem('sentinel_comms_filterQuery')).toContain('M0ABC')
    })

    it('records the expanded station and clears it again', () => {
      const store = useCommsStore()
      store.setSearchExpandedCallsign('M0ABC-9')
      expect(store.searchExpandedCallsign).toBe('M0ABC-9')
      store.setSearchExpandedCallsign('')
      expect(store.searchExpandedCallsign).toBe('')
    })

    it('restores persisted search state on a fresh store', () => {
      localStorage.setItem('sentinel_comms_filterQuery', JSON.stringify('MB7'))
      localStorage.setItem('sentinel_comms_filterExpanded', JSON.stringify('MB7UMS'))
      setActivePinia(createPinia())
      const store = useCommsStore()
      expect(store.searchQuery).toBe('MB7')
      expect(store.searchExpandedCallsign).toBe('MB7UMS')
    })
  })
})
