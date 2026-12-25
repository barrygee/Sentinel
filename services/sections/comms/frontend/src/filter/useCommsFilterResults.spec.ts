import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useCommsFilterResults } from './useCommsFilterResults'
import { useCommsStore, type AprsStation } from '../stores/comms'
import { useRepeatersStore } from '../stores/repeaters'
import type { RepeaterChannel, RepeaterStation } from '../types/repeaters'
import { aprsMessageFixture } from '../testing/aprsFixtures'
import { aprsMessageSearchKey } from './aprsMessageRows'

function station(overrides: Partial<AprsStation> = {}): AprsStation {
  return {
    callsign: 'M0ABC-9',
    latitude: 51.5,
    longitude: -0.1,
    symbol: '/>',
    comment: 'Rolling north',
    course: 90,
    speed: 30,
    altitude: 120,
    path: 'WIDE1-1',
    raw: null,
    last_heard_ms: new Date(2026, 10, 20, 9, 5, 7).getTime(),
    kind: 'station',
    owner: null,
    weather: null,
    weather_ms: null,
    telemetry: null,
    telemetry_ms: null,
    routes: [],
    ...overrides,
  }
}

function channel(overrides: Partial<RepeaterChannel> = {}): RepeaterChannel {
  return {
    id: 1,
    band: '2M',
    channel: 'RV52',
    txMhz: 145.65,
    rxMhz: 145.05,
    modes: ['A'],
    ctcssHz: 118.8,
    dmrColourCode: null,
    heightMagl: 30,
    erpDbw: 10,
    status: 'OPERATIONAL',
    ...overrides,
  }
}

function repeater(overrides: Partial<RepeaterStation> = {}): RepeaterStation {
  return {
    callsign: 'GB3NM',
    latitude: 54.9,
    longitude: -1.6,
    locator: 'IO94FX',
    location: 'NEWCASTLE',
    postcode: 'NE1',
    region: 'NE',
    keeper: 'G0ABC',
    channels: [channel()],
    ...overrides,
  }
}

describe('useCommsFilterResults', () => {
  let commsStore: ReturnType<typeof useCommsStore>
  let repeatersStore: ReturnType<typeof useRepeatersStore>

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    // Filter changes persist through the settings API; keep them off the network.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))
    commsStore = useCommsStore()
    repeatersStore = useRepeatersStore()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('repeatersOn', () => {
    it('is on only while the layer is on and the directory has loaded', () => {
      const results = useCommsFilterResults()
      expect(results.repeatersOn.value).toBe(false)
      commsStore.setRepeatersLayerVisible(true)
      expect(results.repeatersOn.value).toBe(false)
      repeatersStore.stations = [repeater()]
      expect(results.repeatersOn.value).toBe(true)
      commsStore.setRepeatersLayerVisible(false)
      expect(results.repeatersOn.value).toBe(false)
    })
  })

  describe('search box wording', () => {
    it('describes the pane generically when no layer is on', () => {
      const results = useCommsFilterResults()
      expect(results.listboxLabel.value).toBe('Comms map items')
      expect(results.inputLabel.value).toBe('Filter Comms map items by name or callsign')
      expect(results.placeholder.value).toBe('CALLSIGN · SYMBOL · PATH · COMMENT')
    })

    it('names the APRS fields when only stations are listed', () => {
      commsStore.setAprsLayerVisible(true)
      const results = useCommsFilterResults()
      expect(results.listboxLabel.value).toBe('APRS stations')
      expect(results.inputLabel.value).toBe(
        'Filter APRS stations, objects and messages by callsign, name, symbol, path or text',
      )
      expect(results.placeholder.value).toBe('CALLSIGN · SYMBOL · PATH · COMMENT')
    })

    it('names the repeater fields when only repeaters are listed', () => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater()]
      const results = useCommsFilterResults()
      expect(results.listboxLabel.value).toBe('repeaters')
      expect(results.inputLabel.value).toBe('Filter repeaters by name or callsign')
      expect(results.placeholder.value).toBe('CALLSIGN · TOWN · BAND · MODE')
    })

    it('names both sets when both are listed', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater()]
      const results = useCommsFilterResults()
      expect(results.listboxLabel.value).toBe('APRS stations and repeaters')
      expect(results.inputLabel.value).toBe(
        'Filter APRS stations and repeaters by name or callsign',
      )
      expect(results.placeholder.value).toBe('CALLSIGN · TOWN · BAND · MODE')
    })
  })

  describe('items', () => {
    it('lists no stations while the APRS layer is off, whatever has been heard', () => {
      commsStore.aprsStations = [station()]
      expect(useCommsFilterResults().items.value).toEqual([])
    })

    it('lists every heard station, ungrouped, when they are the only set', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const items = useCommsFilterResults().items.value
      expect(items.map((item) => item.key)).toEqual(['M0ABC-9', 'MB7UMS'])
      expect(items.every((item) => item.groupLabel === undefined)).toBe(true)
    })

    it('narrows stations by the trimmed, case-folded search text', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsStations = [station(), station({ callsign: 'MB7UMS', comment: null })]
      commsStore.setSearchQuery('  ROLLING  ')
      expect(useCommsFilterResults().items.value.map((item) => item.key)).toEqual(['M0ABC-9'])
    })

    it('lists every in-view repeater after the stations, with the stations under a heading', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.setRepeatersLayerVisible(true)
      commsStore.aprsStations = [station()]
      repeatersStore.stations = [repeater(), repeater({ callsign: 'GB3DU' })]
      const items = useCommsFilterResults().items.value
      expect(items.map((item) => item.key)).toEqual(['M0ABC-9', 'rpt:GB3NM', 'rpt:GB3DU'])
      expect(items[0]!.groupLabel).toBe('APRS STATIONS')
      expect(items[1]!.groupLabel).toBeUndefined()
    })

    it('narrows repeaters by the search text', () => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater(), repeater({ callsign: 'GB3DU', location: 'DURHAM' })]
      commsStore.setSearchQuery(' Durham ')
      expect(useCommsFilterResults().items.value.map((item) => item.key)).toEqual(['rpt:GB3DU'])
    })

    it('lists only the repeaters inside the map viewport', () => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [
        repeater(),
        repeater({ callsign: 'GB3SO', latitude: 50.9, longitude: -1.4 }),
      ]
      repeatersStore.setViewportBounds({ west: -2, east: -1, south: 54, north: 55 })
      expect(useCommsFilterResults().items.value.map((item) => item.key)).toEqual(['rpt:GB3NM'])
    })

    it('lists no repeaters while the layer is off', () => {
      repeatersStore.stations = [repeater()]
      expect(useCommsFilterResults().items.value).toEqual([])
    })

    it('follows the stores as they change', async () => {
      commsStore.setAprsLayerVisible(true)
      const results = useCommsFilterResults()
      expect(results.items.value).toEqual([])
      commsStore.aprsStations = [station()]
      await nextTick()
      expect(results.items.value.map((item) => item.key)).toEqual(['M0ABC-9'])
    })
  })

  describe('message rows', () => {
    const bulletin = aprsMessageFixture({
      id: 9,
      kind: 'bulletin',
      sender: 'G4BLN',
      addressee: null,
      bulletin_id: '1',
      text: 'Net tonight',
    })

    it('lists bulletins then messages after the stations', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsStations = [station()]
      commsStore.aprsMessages = [aprsMessageFixture({ id: 1 }), bulletin]
      expect(useCommsFilterResults().items.value.map((item) => item.key)).toEqual([
        'M0ABC-9',
        aprsMessageSearchKey(9),
        aprsMessageSearchKey(1),
      ])
    })

    it('hides messages with the APRS layer', () => {
      commsStore.aprsMessages = [aprsMessageFixture()]
      expect(useCommsFilterResults().items.value).toEqual([])
    })

    it('narrows messages by the search text', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsMessages = [aprsMessageFixture({ id: 1 }), bulletin]
      commsStore.setSearchQuery('  NET TONIGHT ')
      expect(useCommsFilterResults().items.value.map((item) => item.key)).toEqual([
        aprsMessageSearchKey(9),
      ])
    })
  })

  describe('emptyMessage', () => {
    it('points to the tabs when no layer is on', () => {
      expect(useCommsFilterResults().emptyMessage.value).toBe(
        'No layers on — use the tabs to add one',
      )
    })

    it('says nothing is in view when only repeaters are on and none are in the viewport', () => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater()]
      repeatersStore.setViewportBounds({ west: 10, east: 11, south: 10, north: 11 })
      expect(useCommsFilterResults().emptyMessage.value).toBe('Nothing in view — repeaters')
    })

    it('says nothing matches when repeaters are in view but the search hides them', () => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater()]
      commsStore.setSearchQuery('zzzz')
      expect(useCommsFilterResults().emptyMessage.value).toBe('Nothing matches')
    })

    it('says nothing matches when stations are listed too, even with no repeater in view', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater()]
      repeatersStore.setViewportBounds({ west: 10, east: 11, south: 10, north: 11 })
      expect(useCommsFilterResults().emptyMessage.value).toBe('Nothing matches')
    })

    it('says nothing has been heard when the APRS list is empty', () => {
      commsStore.setAprsLayerVisible(true)
      expect(useCommsFilterResults().emptyMessage.value).toBe('No APRS stations heard')
    })

    it('says no station matches when only messages are heard and the search hides them', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsMessages = [aprsMessageFixture()]
      commsStore.setSearchQuery('zzzz')
      expect(useCommsFilterResults().emptyMessage.value).toBe('No stations match')
    })

    it('says no station matches when stations are heard but the search hides them', () => {
      commsStore.setAprsLayerVisible(true)
      commsStore.aprsStations = [station()]
      commsStore.setSearchQuery('zzzz')
      expect(useCommsFilterResults().emptyMessage.value).toBe('No stations match')
    })
  })

  describe('row lookups', () => {
    it('finds the repeater a repeater row key names', () => {
      repeatersStore.stations = [repeater(), repeater({ callsign: 'GB3DU' })]
      const { repeaterFor } = useCommsFilterResults()
      expect(repeaterFor('rpt:GB3DU')?.callsign).toBe('GB3DU')
      expect(repeaterFor('rpt:GB3XX')).toBeUndefined()
    })

    it('never treats an APRS row key as a repeater, even when the callsigns match', () => {
      repeatersStore.stations = [repeater()]
      expect(useCommsFilterResults().repeaterFor('GB3NM')).toBeUndefined()
    })

    it('finds a heard station by callsign', () => {
      commsStore.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const { stationFor } = useCommsFilterResults()
      expect(stationFor('MB7UMS')?.callsign).toBe('MB7UMS')
      expect(stationFor('G4XYZ')).toBeUndefined()
    })

    it('finds a held message by its row key, and nothing for other keys', () => {
      commsStore.aprsMessages = [aprsMessageFixture({ id: 3 })]
      const { messageFor } = useCommsFilterResults()
      expect(messageFor(aprsMessageSearchKey(3))?.id).toBe(3)
      expect(messageFor(aprsMessageSearchKey(4))).toBeUndefined()
      expect(messageFor('M0ABC-9')).toBeUndefined()
    })
  })
})
