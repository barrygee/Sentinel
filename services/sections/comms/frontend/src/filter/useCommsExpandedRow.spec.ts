import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useCommsExpandedRow } from './useCommsExpandedRow'
import { useCommsStore, type AprsStation } from '../stores/comms'
import { useRepeatersStore } from '../stores/repeaters'
import type { RepeaterChannel, RepeaterStation } from '../types/repeaters'
import { aprsMessageFixture } from '../testing/aprsFixtures'
import { aprsMessageSearchKey } from './aprsMessageRows'

enableAutoUnmount(afterEach)

function station(callsign: string): AprsStation {
  return {
    callsign,
    latitude: 51.5,
    longitude: -0.1,
    symbol: '/>',
    comment: null,
    course: null,
    speed: null,
    altitude: null,
    path: null,
    raw: null,
    last_heard_ms: 0,
    kind: 'station',
    owner: null,
    weather: null,
    weather_ms: null,
    telemetry: null,
    telemetry_ms: null,
    routes: [],
  }
}

function repeater(
  callsign: string,
  channelOverrides: Partial<RepeaterChannel> = {},
): RepeaterStation {
  return {
    callsign,
    latitude: 54.9,
    longitude: -1.6,
    locator: null,
    location: null,
    postcode: null,
    region: null,
    keeper: null,
    channels: [
      {
        id: 1,
        band: '2M',
        channel: 'RV52',
        txMhz: 145.65,
        rxMhz: 145.05,
        modes: ['A'],
        ctcssHz: null,
        dmrColourCode: null,
        heightMagl: null,
        erpDbw: null,
        status: 'OPERATIONAL',
        ...channelOverrides,
      },
    ],
  }
}

// Mounts the composable in a host component, so its document listener is live.
function setup() {
  return mount(
    defineComponent({
      setup() {
        useCommsExpandedRow()
        return () => h('div')
      },
    }),
  )
}

describe('useCommsExpandedRow', () => {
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

  describe('a station clicked on the map', () => {
    it('expands its row', () => {
      setup()
      document.dispatchEvent(
        new CustomEvent('aprs-station-selected', { detail: { callsign: 'M0ABC-9' } }),
      )
      expect(commsStore.searchExpandedCallsign).toBe('M0ABC-9')
    })

    it('stops listening once the pane unmounts', () => {
      setup().unmount()
      document.dispatchEvent(
        new CustomEvent('aprs-station-selected', { detail: { callsign: 'M0ABC-9' } }),
      )
      expect(commsStore.searchExpandedCallsign).toBe('')
    })
  })

  describe('APRS rows', () => {
    beforeEach(() => {
      commsStore.aprsStations = [station('M0ABC-9'), station('MB7UMS')]
    })

    it('collapses the expanded station once it ages out of the snapshot', async () => {
      commsStore.setSearchExpandedCallsign('M0ABC-9')
      setup()
      commsStore.aprsStations = [station('MB7UMS')]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('')
    })

    it('collapses it when the list drops it in place, not only when replaced', async () => {
      commsStore.setSearchExpandedCallsign('M0ABC-9')
      setup()
      commsStore.aprsStations.splice(0, 1)
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('')
    })

    it('keeps the expanded station open while it is still heard', async () => {
      commsStore.setSearchExpandedCallsign('MB7UMS')
      setup()
      commsStore.aprsStations = [station('MB7UMS')]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('MB7UMS')
    })

    it('never shuts a repeater row on an APRS poll', async () => {
      commsStore.setSearchExpandedCallsign('rpt:GB3NM')
      setup()
      commsStore.aprsStations = [station('MB7UMS')]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('rpt:GB3NM')
    })

    it('touches nothing when no row is expanded', async () => {
      setup()
      const setExpanded = vi.spyOn(commsStore, 'setSearchExpandedCallsign')
      commsStore.aprsStations = [station('MB7UMS')]
      await nextTick()
      expect(setExpanded).not.toHaveBeenCalled()
    })
  })

  describe('message rows', () => {
    beforeEach(() => {
      commsStore.aprsMessages = [aprsMessageFixture({ id: 1 }), aprsMessageFixture({ id: 2 })]
    })

    it('never shuts a message row on a station poll', async () => {
      commsStore.setSearchExpandedCallsign(aprsMessageSearchKey(1))
      setup()
      commsStore.aprsStations = [station('MB7UMS')]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe(aprsMessageSearchKey(1))
    })

    it('collapses the expanded message once it ages out', async () => {
      commsStore.setSearchExpandedCallsign(aprsMessageSearchKey(1))
      setup()
      commsStore.aprsMessages = [aprsMessageFixture({ id: 2 })]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('')
    })

    it('keeps the expanded message open while it is still held', async () => {
      commsStore.setSearchExpandedCallsign(aprsMessageSearchKey(2))
      setup()
      commsStore.aprsMessages = [aprsMessageFixture({ id: 2 })]
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe(aprsMessageSearchKey(2))
    })

    it('leaves a station row alone when the messages change', async () => {
      commsStore.aprsStations = [station('M0ABC-9')]
      commsStore.setSearchExpandedCallsign('M0ABC-9')
      setup()
      commsStore.aprsMessages = []
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('M0ABC-9')
    })
  })

  describe('repeater rows', () => {
    beforeEach(() => {
      commsStore.setRepeatersLayerVisible(true)
      repeatersStore.stations = [repeater('GB3NM'), repeater('GB7DN', { band: '70CM' })]
    })

    it('collapses the expanded repeater when the filters remove it from the map', async () => {
      commsStore.setSearchExpandedCallsign('rpt:GB3NM')
      setup()
      repeatersStore.toggleBand('70CM')
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('')
    })

    it('keeps the expanded repeater open while the filters still show it', async () => {
      commsStore.setSearchExpandedCallsign('rpt:GB7DN')
      setup()
      repeatersStore.toggleBand('70CM')
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('rpt:GB7DN')
    })

    it('collapses the expanded repeater when the repeaters layer is switched off', async () => {
      commsStore.setSearchExpandedCallsign('rpt:GB3NM')
      setup()
      commsStore.setRepeatersLayerVisible(false)
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('')
    })

    it('leaves an expanded APRS row alone when the repeater filters change', async () => {
      commsStore.setSearchExpandedCallsign('M0ABC-9')
      commsStore.aprsStations = [station('M0ABC-9')]
      setup()
      repeatersStore.toggleBand('70CM')
      commsStore.setRepeatersLayerVisible(false)
      await nextTick()
      expect(commsStore.searchExpandedCallsign).toBe('M0ABC-9')
    })
  })
})
