import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import CommsFilter from './CommsFilter.vue'
import MeshLiveLog from '@sentinel/meshcore/log/MeshLiveLog.vue'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import MeshScopes from '@sentinel/meshcore/radio/MeshScopes.vue'
import { commsMeshApi } from './composables/commsMesh'
import { useCommsStore, type AprsStation } from './stores/comms'
import { useRepeatersStore } from './stores/repeaters'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import CommsRepeaterDetails from './CommsRepeaterDetails.vue'
import CommsRepeaterFilters from './CommsRepeaterFilters.vue'
import { repeaterSearchKey } from './constants/repeaters'
import type { RepeaterChannel, RepeaterStation } from './types/repeaters'
import CommsAprsMessageDetails from './filter/CommsAprsMessageDetails.vue'
import CommsAprsReceiverRange from './filter/CommsAprsReceiverRange.vue'
import CommsAprsStationAccordion from './filter/CommsAprsStationAccordion.vue'
import { aprsMessageFixture } from './testing/aprsFixtures'
import { aprsMessageSearchKey } from './filter/aprsMessageRows'

/**
 * Mount the pane and unfold every group heading — the Comms pane starts its
 * station groups collapsed, and most assertions here are about the
 * rows inside them.
 */
async function mountWithGroupsOpen(options: { attachTo?: Element } = {}) {
  const wrapper = mount(CommsFilter, options)
  for (const heading of wrapper.findAll('.bfp-group-heading')) await heading.trigger('click')
  return wrapper
}

function station(overrides: Partial<AprsStation> = {}): AprsStation {
  return {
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
    last_heard_ms: new Date(2026, 6, 25, 21, 33, 47).getTime(),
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

describe('CommsFilter', () => {
  let store: ReturnType<typeof useCommsStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    // The store polls on demand elsewhere; this pane only reads the snapshot.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [] }) }),
    )
    store = useCommsStore()
    // Every Comms layer now starts OFF (the store lights exactly one from the
    // persisted `comms.defaultLayers`), so the APRS cases switch it on
    // explicitly — the pane lists only what the map is drawing.
    store.setAprsLayerVisible(true)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('offers the receiver range once stations are heard, and not for repeaters', async () => {
    store.selectLayer('aprs')
    store.aprsStations = []
    const wrapper = mount(CommsFilter)
    expect(wrapper.findComponent(CommsAprsReceiverRange).exists()).toBe(false)
    store.aprsStations = [station()]
    await flushPromises()
    expect(wrapper.findComponent(CommsAprsReceiverRange).exists()).toBe(true)
    store.selectLayer('repeaters')
    await flushPromises()
    expect(wrapper.findComponent(CommsAprsReceiverRange).exists()).toBe(false)
  })

  describe('station list', () => {
    it('lists every heard station by callsign, symbol and heard time', () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS', symbol: '/#' })]
      const wrapper = mount(CommsFilter)
      const rows = wrapper.findAll('.bfp-result-item')
      expect(rows).toHaveLength(2)
      expect(rows[0]!.find('.bfp-result-primary').text()).toBe('M0ABC-9')
      expect(rows[0]!.find('.bfp-result-secondary').text()).toBe('Car · 21:33:47')
      expect(rows[1]!.find('.bfp-result-secondary').text()).toContain('Digipeater')
    })

    it('tells the operator when nothing has been heard', () => {
      expect(mount(CommsFilter).find('.bfp-no-results').text()).toBe('No APRS stations heard')
    })

    it('distinguishes "nothing heard" from "nothing matches the search"', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('ZZZZ')
      await flushPromises()
      expect(wrapper.find('.bfp-no-results').text()).toBe('No stations match')
    })

    it('drops a station from the list as soon as it ages out of the snapshot', async () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(2)

      // The retention window expires the station server-side; the next poll
      // simply omits it, and the list must follow the map immediately.
      store.aprsStations = [station({ callsign: 'MB7UMS' })]
      await flushPromises()
      const rows = wrapper.findAll('.bfp-result-item')
      expect(rows).toHaveLength(1)
      expect(rows[0]!.find('.bfp-result-primary').text()).toBe('MB7UMS')
    })

    it('adds a newly heard station to the list', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      store.aprsStations = [station(), station({ callsign: 'NEW-1' })]
      await flushPromises()
      expect(wrapper.text()).toContain('NEW-1')
    })
  })

  describe('parity with the map', () => {
    it('empties the list when the APRS layer is hidden', async () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(2)

      // Hiding the layer clears the map, so the list must not keep listing
      // stations that are no longer plotted. With no other layer on, the pane
      // says how to get one back rather than reporting an empty data set.
      store.setAprsLayerVisible(false)
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(0)
      expect(wrapper.find('.bfp-no-results').text()).toBe('No layers on — use the tabs to add one')
    })

    it('restores the list when the layer is shown again', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      store.setAprsLayerVisible(false)
      await flushPromises()
      store.setAprsLayerVisible(true)
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
    })

    it('reports no layers on even while a search is active', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('M0ABC')
      store.setAprsLayerVisible(false)
      await flushPromises()
      expect(wrapper.find('.bfp-no-results').text()).toBe('No layers on — use the tabs to add one')
    })

    it('names the search field generically when no layer is on', async () => {
      const wrapper = mount(CommsFilter)
      store.setAprsLayerVisible(false)
      await flushPromises()
      expect(wrapper.find('input').attributes('aria-label')).toBe(
        'Filter Comms map items by name or callsign',
      )
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    })
  })

  describe('search', () => {
    beforeEach(() => {
      store.aprsStations = [
        station({ callsign: 'M0ABC-9', symbol: '/>', comment: 'rolling', path: 'WIDE1-1' }),
        station({ callsign: 'MB7UMS', symbol: '/#', comment: 'tyneside', path: 'WIDE2-2' }),
      ]
    })

    it('matches on callsign', async () => {
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('mb7')
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
      expect(wrapper.text()).toContain('MB7UMS')
    })

    it('matches on the decoded symbol type', async () => {
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('digipeater')
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
      expect(wrapper.text()).toContain('MB7UMS')
    })

    it('matches on comment and on path', async () => {
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('rolling')
      await flushPromises()
      expect(wrapper.text()).toContain('M0ABC-9')

      store.setSearchQuery('WIDE2')
      await flushPromises()
      expect(wrapper.text()).toContain('MB7UMS')
      expect(wrapper.text()).not.toContain('M0ABC-9')
    })

    it('ignores case and surrounding whitespace', async () => {
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('  MB7ums  ')
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
    })

    it('shows every station for an empty query', async () => {
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('')
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(2)
    })

    it('tolerates stations with no comment or path', async () => {
      store.aprsStations = [station({ comment: null, path: null })]
      const wrapper = mount(CommsFilter)
      store.setSearchQuery('M0ABC')
      await flushPromises()
      expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
    })

    it('writes edits back to the store so the query survives navigation', async () => {
      const wrapper = mount(CommsFilter)
      await wrapper.find('input').setValue('MB7')
      expect(store.searchQuery).toBe('MB7')
    })
  })

  describe('expanded station', () => {
    it('shows every APRS field, including the raw frame', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()

      const text = wrapper.find('.bfp-accordion-body').text()
      expect(text).toContain('M0ABC-9')
      expect(text).toContain('21:33:47')
      expect(text).toContain('51.50000')
      expect(text).toContain('-0.10000')
      expect(text).toContain('120 M')
      expect(text).toContain('90°')
      expect(text).toContain('30 KM/H')
      expect(text).toContain('WIDE1-1')
      expect(text).toContain('rolling')
      // Every APRS value renders inside the wrapper that uppercases and
      // resizes it; the repeater accordion is outside it.
      expect(wrapper.find('.bfp-accordion-body .comms-aprs-details').exists()).toBe(true)

      // The raw frame is reference material, so it starts collapsed.
      expect(wrapper.find('.comms-filter-raw-body').exists()).toBe(false)
      await wrapper.find('.comms-filter-raw-toggle').trigger('click')
      expect(wrapper.find('.comms-filter-raw-body').text()).toBe('M0ABC-9>APRS:!x')
    })

    it('keeps the raw frame collapsed until asked for, and labels the control', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()

      const toggle = wrapper.find('.comms-filter-raw-toggle')
      expect(toggle.attributes('aria-expanded')).toBe('false')
      expect(toggle.text()).toContain('RAW')

      await toggle.trigger('click')
      expect(toggle.attributes('aria-expanded')).toBe('true')
      // The control names the region it opens, for assistive tech.
      expect(toggle.attributes('aria-controls')).toBe(
        wrapper.find('.comms-filter-raw-body').attributes('id'),
      )

      await toggle.trigger('click')
      expect(wrapper.find('.comms-filter-raw-body').exists()).toBe(false)
    })

    it('points the raw chevron the same way as the row chevron', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()

      // Right when closed, down when open — the convention the row above uses.
      const chevron = wrapper.find('.comms-filter-raw-chevron')
      expect(chevron.classes()).not.toContain('open')
      await wrapper.find('.comms-filter-raw-toggle').trigger('click')
      expect(wrapper.find('.comms-filter-raw-chevron').classes()).toContain('open')
    })

    it('does not collapse the station row when the raw frame is toggled', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()
      await wrapper.find('.comms-filter-raw-toggle').trigger('click')
      // The toggle sits inside the row, whose own click collapses it.
      expect(store.searchExpandedCallsign).toBe('M0ABC-9')
      expect(wrapper.find('.bfp-accordion-body').exists()).toBe(true)
    })

    it('closes the raw frame again when a different station is opened', async () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()
      await wrapper.find('.comms-filter-raw-toggle').trigger('click')
      expect(wrapper.find('.comms-filter-raw-body').exists()).toBe(true)

      store.setSearchExpandedCallsign('MB7UMS')
      await flushPromises()
      expect(wrapper.find('.comms-filter-raw-body').exists()).toBe(false)
    })

    it('shows the symbol as its icon, still named for assistive tech', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()

      // The same glyph the map draws, rather than the word for it — but the
      // type is still announced, so nothing is lost by dropping the text.
      const symbol = wrapper.find('.bfp-accordion-body .aprs-symbol')
      expect(symbol.exists()).toBe(true)
      expect(symbol.attributes('aria-label')).toBe('Car')
      expect(wrapper.find('.bfp-accordion-body').text()).not.toContain('Car')
    })

    it('shows all fields even when they are hidden on the map label', async () => {
      // The accordion is the full record; the label fields are display-only.
      store.setAprsLabelFields({
        time: false,
        callsign: false,
        symbol: false,
        symbolText: false,
        latitude: false,
        longitude: false,
        course: false,
        speed: false,
        altitude: false,
        path: false,
        comment: false,
        weatherTemperature: false,
        weatherHumidity: false,
        weatherPressure: false,
        weatherWind: false,
        weatherGust: false,
        weatherRain: false,
        owner: false,
        telemetry: false,
      })
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()
      const text = wrapper.find('.bfp-accordion-body').text()
      expect(text).toContain('30 KM/H')
      expect(text).toContain('WIDE1-1')
    })

    it('dashes the fields the packet did not carry', async () => {
      store.aprsStations = [
        station({
          course: null,
          speed: null,
          altitude: null,
          path: null,
          comment: null,
          raw: null,
        }),
      ]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()
      const text = wrapper.find('.bfp-accordion-body').text()
      expect(text).not.toContain('KM/H')
      expect(text.match(/—/g)!.length).toBeGreaterThanOrEqual(5)
      // …including the raw frame, once its disclosure is opened.
      await wrapper.find('.comms-filter-raw-toggle').trigger('click')
      expect(wrapper.find('.comms-filter-raw-body').text()).toBe('—')
    })

    it('records the expansion on the store so it survives a remount', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      expect(store.searchExpandedCallsign).toBe('M0ABC-9')

      const remounted = mount(CommsFilter)
      await flushPromises()
      expect(remounted.find('.bfp-accordion-body').exists()).toBe(true)
    })

    it('collapses when the expanded station ages out', async () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      expect(store.searchExpandedCallsign).toBe('M0ABC-9')

      store.aprsStations = [station({ callsign: 'MB7UMS' })]
      await flushPromises()
      expect(store.searchExpandedCallsign).toBe('')
      expect(wrapper.find('.bfp-accordion-body').exists()).toBe(false)
    })

    it('keeps the expansion while the station is still being heard', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      store.aprsStations = [station({ latitude: 51.6 })]
      await flushPromises()
      expect(store.searchExpandedCallsign).toBe('M0ABC-9')
      expect(wrapper.find('.bfp-accordion-body').exists()).toBe(true)
    })

    it('leaves an already-empty expansion alone when the list changes', async () => {
      store.aprsStations = [station()]
      mount(CommsFilter)
      store.aprsStations = []
      await flushPromises()
      expect(store.searchExpandedCallsign).toBe('')
    })
  })

  describe('map hand-off', () => {
    it('expands the station clicked on the map', async () => {
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      document.dispatchEvent(
        new CustomEvent('aprs-station-selected', { detail: { callsign: 'MB7UMS' } }),
      )
      await flushPromises()
      expect(store.searchExpandedCallsign).toBe('MB7UMS')
      expect(wrapper.find('#comms-filter-row-MB7UMS').classes()).toContain('bfp-expanded')
    })

    it('stops listening once the pane is unmounted', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      wrapper.unmount()
      document.dispatchEvent(
        new CustomEvent('aprs-station-selected', { detail: { callsign: 'M0ABC-9' } }),
      )
      await flushPromises()
      expect(store.searchExpandedCallsign).toBe('')
    })
  })

  it('uses the app accent, matching the Air and Space filter panes', () => {
    store.aprsStations = [station()]
    const wrapper = mount(CommsFilter)
    expect(wrapper.find('.bfp-results').attributes('style')).toContain(
      '--bfp-accent: var(--accent-text)',
    )
  })

  describe('accessibility', () => {
    it('opens a message row onto its details, not a station panel', async () => {
      const message = aprsMessageFixture({ id: 5 })
      store.aprsStations = [station()]
      store.aprsMessages = [message]
      store.setSearchExpandedCallsign(aprsMessageSearchKey(5))
      const wrapper = await mountWithGroupsOpen()
      await flushPromises()
      expect(wrapper.getComponent(CommsAprsMessageDetails).props('message')).toEqual(message)
      expect(wrapper.findComponent(CommsAprsStationAccordion).exists()).toBe(false)
    })

    it("hands a station's panel every message, to pick out its own", async () => {
      const messages = [aprsMessageFixture({ id: 5 })]
      store.aprsStations = [station()]
      store.aprsMessages = messages
      store.setSearchExpandedCallsign('M0ABC-9')
      const wrapper = mount(CommsFilter)
      await flushPromises()
      expect(wrapper.getComponent(CommsAprsStationAccordion).props('messages')).toEqual(messages)
    })

    it('has no violations with a message expanded', async () => {
      store.aprsMessages = [aprsMessageFixture({ id: 5 })]
      store.setSearchExpandedCallsign(aprsMessageSearchKey(5))
      const wrapper = await mountWithGroupsOpen()
      await flushPromises()
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    })

    it('has no violations listing stations', async () => {
      // `region` is disabled: the pane is teleported into the sidebar's
      // landmark, which an isolated mount cannot provide.
      store.aprsStations = [station(), station({ callsign: 'MB7UMS' })]
      const wrapper = mount(CommsFilter)
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    })

    it('has no violations with a station expanded', async () => {
      store.aprsStations = [station()]
      const wrapper = mount(CommsFilter)
      await wrapper.find('.bfp-result-item').trigger('click')
      await flushPromises()
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    })

    it('names the search field for screen readers', () => {
      expect(mount(CommsFilter).find('input').attributes('aria-label')).toBe(
        'Filter APRS stations, objects and messages by callsign, name, symbol, path or text',
      )
    })
  })
})

// ── UK repeater directory ──────────────────────────────────────────────────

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

describe('CommsFilter — repeaters', () => {
  let store: ReturnType<typeof useCommsStore>
  let repeatersStore: ReturnType<typeof useRepeatersStore>
  let radio: ReturnType<typeof provideFakeRadio>
  let notificationsStore: ReturnType<typeof useNotificationsStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ stations: [] }) }),
    )
    store = useCommsStore()
    // The repeaters layer starts off like every other Comms layer; switch it on
    // so the pane lists the directory the map is drawing.
    store.selectLayer('repeaters')
    repeatersStore = useRepeatersStore()
    repeatersStore.stations = [repeater()]
    // The SDR is reached through the shell's `radio` capability; a fake
    // stands in for the sdr section so these specs never touch its store.
    radio = provideFakeRadio()
    notificationsStore = useNotificationsStore()
  })
  afterEach(() => {
    radio.withdraw()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('lists every filtered repeater in view, with the filter chips above them', () => {
    const wrapper = mount(CommsFilter)
    expect(wrapper.findComponent(CommsRepeaterFilters).exists()).toBe(true)
    const rows = wrapper.findAll('.bfp-result-item')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.find('.bfp-result-primary').text()).toBe('GB3NM')
    expect(rows[0]!.find('.bfp-result-secondary').text()).toBe('NEWCASTLE · 2M · FM')
    expect(rows[0]!.attributes('id')).toBe('comms-filter-row-rpt-GB3NM')
    expect(wrapper.find('#comms-filter-opt-rpt-GB3NM').attributes('aria-label')).toBe(
      'Repeater GB3NM, NEWCASTLE, 2M, FM',
    )
    expect(wrapper.find('input').attributes('placeholder')).toBe('CALLSIGN · TOWN · BAND · MODE')
    expect(wrapper.find('input').attributes('aria-label')).toBe(
      'Filter repeaters by name or callsign',
    )
  })

  it('marks an off-air site in the row and its accessible name, withheld location and all', () => {
    repeatersStore.stations = [
      repeater({
        callsign: 'GB3XX',
        location: null,
        channels: [channel({ status: 'NOT OPERATIONAL', band: '70CM', modes: ['M', 'A'] })],
      }),
    ]
    const wrapper = mount(CommsFilter)
    expect(wrapper.find('.bfp-result-secondary').text()).toBe('70CM · FM · DMR · OFF AIR')
    expect(wrapper.find('#comms-filter-opt-rpt-GB3XX').attributes('aria-label')).toBe(
      'Repeater GB3XX, location withheld, 70CM, FM · DMR, not operational',
    )
  })

  it('hides the chips and the list when the layer is off', async () => {
    const wrapper = mount(CommsFilter)
    store.setRepeatersLayerVisible(false)
    await flushPromises()
    expect(wrapper.findComponent(CommsRepeaterFilters).exists()).toBe(false)
    expect(wrapper.findAll('.bfp-result-item')).toHaveLength(0)
    expect(wrapper.find('.bfp-no-results').text()).toBe('No layers on — use the tabs to add one')
  })

  it('shows no repeater list until the directory has loaded', () => {
    repeatersStore.stations = []
    const wrapper = mount(CommsFilter)
    expect(wrapper.findComponent(CommsRepeaterFilters).exists()).toBe(false)
    expect(wrapper.find('.bfp-no-results').text()).toBe('No layers on — use the tabs to add one')
  })

  it('matches a repeater on callsign, town, locator, band and mode', async () => {
    repeatersStore.stations = [
      repeater(),
      repeater({
        callsign: 'GB3DU',
        location: 'DURHAM',
        locator: 'IO94GS',
        channels: [channel({ band: '70CM', modes: ['M'] })],
      }),
    ]
    const wrapper = mount(CommsFilter)
    for (const [needle, expected] of [
      ['gb3du', ['GB3DU']],
      ['newcastle', ['GB3NM']],
      ['io94gs', ['GB3DU']],
      ['70cm', ['GB3DU']],
      ['dmr', ['GB3DU']],
      ['zzz', []],
    ] as Array<[string, string[]]>) {
      store.setSearchQuery(needle)
      await flushPromises()
      expect(
        wrapper.findAll('.bfp-result-item').map((row) => row.find('.bfp-result-primary').text()),
      ).toEqual(expected)
    }
    expect(wrapper.find('.bfp-no-results').text()).toBe('Nothing matches')
  })

  it('tolerates a site whose register entry withheld the town and locator', async () => {
    repeatersStore.stations = [repeater({ location: null, locator: null })]
    const wrapper = mount(CommsFilter)
    store.setSearchQuery('gb3nm')
    await flushPromises()
    expect(wrapper.findAll('.bfp-result-item')).toHaveLength(1)
  })

  it('says nothing is in view when the viewport holds no repeater', () => {
    repeatersStore.setViewportBounds({ west: 10, east: 11, south: 10, north: 11 })
    expect(mount(CommsFilter).find('.bfp-no-results').text()).toBe('Nothing in view — repeaters')
  })

  it('lists both sets together, stations first, with a joined label', async () => {
    store.setAprsLayerVisible(true)
    store.aprsStations = [station()]
    const wrapper = await mountWithGroupsOpen()
    expect(
      wrapper.findAll('.bfp-result-item').map((row) => row.find('.bfp-result-primary').text()),
    ).toEqual(['M0ABC-9', 'GB3NM'])
    expect(wrapper.find('input').attributes('aria-label')).toBe(
      'Filter APRS stations and repeaters by name or callsign',
    )
    expect(wrapper.find('input').attributes('placeholder')).toBe('CALLSIGN · TOWN · BAND · MODE')
  })

  it('expands a repeater row into its details, keeping an APRS callsign clash apart', async () => {
    store.setAprsLayerVisible(true)
    // A keeper beaconing from the site: same callsign, different row key.
    store.aprsStations = [station({ callsign: 'GB3NM' })]
    const wrapper = await mountWithGroupsOpen()
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    expect(store.searchExpandedCallsign).toBe(repeaterSearchKey('GB3NM'))
    const details = wrapper.findComponent(CommsRepeaterDetails)
    expect(details.exists()).toBe(true)
    expect(details.props('station').callsign).toBe('GB3NM')
    // The APRS row with the same callsign stays shut.
    expect(wrapper.find('#comms-filter-row-GB3NM').classes()).not.toContain('bfp-expanded')
  })

  it('flies the map to a site when its position is clicked', async () => {
    const wrapper = mount(CommsFilter)
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    const dispatched = vi.spyOn(document, 'dispatchEvent')
    await wrapper.find('.comms-repeater-locate').trigger('click')
    const event = dispatched.mock.calls[0]![0] as CustomEvent<{ callsign: string }>
    expect(event.type).toBe('comms-locate-repeater')
    expect(event.detail.callsign).toBe('GB3NM')
  })

  it('collapses an expanded repeater the filters have removed from the map', async () => {
    const wrapper = mount(CommsFilter)
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    expect(store.searchExpandedCallsign).toBe(repeaterSearchKey('GB3NM'))

    // A band the site does not carry: the map drops the site, so the pane must
    // not keep its row open.
    repeatersStore.filters = { bands: ['23CM'], modes: [], status: 'all' }
    await flushPromises()
    expect(store.searchExpandedCallsign).toBe('')
  })

  it('collapses an expanded repeater when the layer itself goes off', async () => {
    const wrapper = mount(CommsFilter)
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    store.setRepeatersLayerVisible(false)
    await flushPromises()
    expect(store.searchExpandedCallsign).toBe('')
  })

  it('keeps an expanded repeater open while it still passes the filters', async () => {
    repeatersStore.stations = [repeater(), repeater({ callsign: 'GB3DU' })]
    const wrapper = mount(CommsFilter)
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    repeatersStore.filters = { bands: ['2M'], modes: [], status: 'all' }
    await flushPromises()
    expect(store.searchExpandedCallsign).toBe(repeaterSearchKey('GB3NM'))
  })

  it('leaves a non-repeater expansion alone when the repeater filters change', async () => {
    store.setAprsLayerVisible(true)
    store.aprsStations = [station()]
    const wrapper = await mountWithGroupsOpen()
    await wrapper.find('#comms-filter-row-M0ABC-9').trigger('click')
    repeatersStore.filters = { bands: ['23CM'], modes: [], status: 'all' }
    await flushPromises()
    expect(store.searchExpandedCallsign).toBe('M0ABC-9')
  })

  describe('tuning the SDR', () => {
    it('tunes the output frequency and notifies, switching digital decode off for FM', async () => {
      radio.state.connected = true
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper.find('[title="Tune to 145.6500 NFM"]').trigger('click')

      expect(radio.tune.mock.calls[0]![0]).toEqual({
        hz: 145_650_000,
        mode: 'NFM',
        satName: 'GB3NM 2M output',
        digital: false,
      })
      expect(notificationsStore.items[0]).toMatchObject({
        title: 'GB3NM 2M OUTPUT',
        detail: 'Tuned 145.6500 MHz NFM',
      })
    })

    it('tunes the input frequency and switches digital decode on for a DMR channel', async () => {
      radio.state.connected = true
      repeatersStore.stations = [repeater({ channels: [channel({ modes: ['M'] })] })]
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper.find('[title="Tune to 145.0500 NFM"]').trigger('click')

      const request = radio.tune.mock.calls[0]![0]
      expect(request.hz).toBe(145_050_000)
      expect(request.satName).toBe('GB3NM 2M input')
      expect(request.digital).toBe(true)
      expect(notificationsStore.items[0]!.detail).toBe('Tuned 145.0500 MHz NFM · digital decode on')
    })

    it('asks for an SDR instead of tuning when none is connected, and clears the hint once one is', async () => {
      radio.state.connected = false
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper.find('[title="Connect an SDR to tune"]').trigger('click')
      expect(radio.tune).not.toHaveBeenCalled()
      // Announced, not just styled — the hint is a live status region.
      expect(wrapper.find('[role="status"]').text()).toBe('Connect an SDR before tuning')
      expect(notificationsStore.items).toHaveLength(0)

      radio.state.connected = true
      await flushPromises()
      await wrapper.find('[title="Tune to 145.6500 NFM"]').trigger('click')
      expect(radio.tune).toHaveBeenCalledOnce()
      await flushPromises()
      expect(wrapper.find('[role="status"]').exists()).toBe(false)
    })
  })

  describe('saving a repeater frequency', () => {
    it('files the output under a REPEATERS group, with the site details as notes', async () => {
      const groupSpy = radio.frequencies.ensureGroup.mockResolvedValue(7)
      const saveSpy = radio.frequencies.save
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper
        .find('[aria-label="Save 145.6500 NFM to the frequency manager"]')
        .trigger('click')
      await flushPromises()

      expect(groupSpy).toHaveBeenCalledWith('Repeaters')
      expect(saveSpy).toHaveBeenCalledWith({
        label: 'GB3NM 2M OUT',
        frequency_hz: 145_650_000,
        mode: 'NFM',
        notes: 'NEWCASTLE · FM · Access 118.8 Hz · ukrepeater.net (RSGB ETCC)',
        group_ids: [7],
      })
      expect(notificationsStore.items[0]).toMatchObject({
        title: 'GB3NM 2M OUT',
        detail: 'Saved 145.6500 MHz NFM to the frequency manager',
      })
    })

    it('omits the access note (and the town) when the register carries neither', async () => {
      repeatersStore.stations = [
        repeater({
          location: null,
          channels: [channel({ ctcssHz: null, dmrColourCode: null })],
        }),
      ]
      radio.frequencies.ensureGroup.mockResolvedValue(7)
      const saveSpy = radio.frequencies.save
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper
        .find('[aria-label="Save 145.0500 NFM to the frequency manager"]')
        .trigger('click')
      await flushPromises()

      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          label: 'GB3NM 2M IN',
          notes: 'FM · ukrepeater.net (RSGB ETCC)',
        }),
      )
    })

    it('says so rather than failing silently when the save cannot be filed', async () => {
      radio.frequencies.ensureGroup.mockRejectedValue(new Error('offline'))
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper
        .find('[aria-label="Save 145.6500 NFM to the frequency manager"]')
        .trigger('click')
      await flushPromises()

      expect(notificationsStore.items[0]).toMatchObject({
        title: 'GB3NM 2M OUT',
        detail: 'Could not save the frequency — is the backend reachable?',
      })
    })

    it('shows a stored frequency as saved and removes it again on click', async () => {
      radio.state.storedHz = [145_650_000]
      const removeSpy = radio.frequencies.remove
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      const bookmark = wrapper.find('[aria-label="Remove 145.6500 NFM from the frequency manager"]')
      expect(bookmark.attributes('aria-pressed')).toBe('true')
      // The input of the same channel is not stored, so its bookmark is empty.
      expect(
        wrapper.find('[aria-label="Save 145.0500 NFM to the frequency manager"]').exists(),
      ).toBe(true)

      await bookmark.trigger('click')
      await flushPromises()
      expect(removeSpy).toHaveBeenCalledWith(145_650_000)
      expect(notificationsStore.items[0]).toMatchObject({
        title: 'GB3NM 2M OUT',
        detail: 'Removed 145.6500 MHz from the frequency manager',
      })
    })

    it('says so when the removal cannot be completed', async () => {
      radio.state.storedHz = [145_050_000]
      radio.frequencies.remove.mockRejectedValue(new Error('offline'))
      const wrapper = mount(CommsFilter)
      await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

      await wrapper
        .find('[aria-label="Remove 145.0500 NFM from the frequency manager"]')
        .trigger('click')
      await flushPromises()

      expect(notificationsStore.items[0]).toMatchObject({
        title: 'GB3NM 2M IN',
        detail: 'Could not remove the frequency — is the backend reachable?',
      })
    })

    it('asks the radio to load its frequency list on mount, so bookmarks are right from the first open', () => {
      mount(CommsFilter)
      expect(radio.frequencies.ensureLoaded).toHaveBeenCalledOnce()
    })

    describe('with no SDR section providing a radio', () => {
      beforeEach(() => {
        radio.withdraw()
      })

      it('shows every bookmark as unsaved', async () => {
        const wrapper = mount(CommsFilter)
        await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
        expect(
          wrapper.find('[aria-label="Save 145.6500 NFM to the frequency manager"]').exists(),
        ).toBe(true)
      })

      it('says the save could not be filed, as for an unreachable backend', async () => {
        const wrapper = mount(CommsFilter)
        await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

        await wrapper
          .find('[aria-label="Save 145.6500 NFM to the frequency manager"]')
          .trigger('click')
        await flushPromises()

        expect(notificationsStore.items[0]).toMatchObject({
          detail: 'Could not save the frequency — is the backend reachable?',
        })
      })

      it('asks for an SDR instead of tuning', async () => {
        const wrapper = mount(CommsFilter)
        await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')

        await wrapper.find('[title="Connect an SDR to tune"]').trigger('click')

        expect(wrapper.find('[role="status"]').text()).toBe('Connect an SDR before tuning')
      })
    })
  })

  it('has no accessibility violations with a repeater expanded', async () => {
    radio.state.connected = true
    const wrapper = mount(CommsFilter, { attachTo: document.body })
    await wrapper.find('#comms-filter-row-rpt-GB3NM').trigger('click')
    expect(
      await axe(wrapper.element.parentElement!, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})

describe('CommsFilter — MESH', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows the MeshCore live log in place of the station list while MESH is the layer', () => {
    useCommsStore().selectLayer('mesh')
    const wrapper = mount(CommsFilter, {
      props: {
        meshStatus: {
          configured: false,
          configError: null,
          bluetoothPinEntry: 'sentinel',
          sources: [],
        },
      },
    })
    const log = wrapper.findComponent(MeshLiveLog)
    expect(log.exists()).toBe(true)
    expect(log.props('status')).toEqual({
      configured: false,
      configError: null,
      bluetoothPinEntry: 'sentinel',
      sources: [],
    })
    expect(wrapper.find('.bfp-group-heading').exists()).toBe(false)
    expect(wrapper.text()).toContain('No MeshCore source is set.')
  })

  it('shows the scopes in place of the log', () => {
    useCommsStore().selectLayer('mesh')
    useCommsStore().setMeshPane('scopes')
    const wrapper = mount(CommsFilter, { props: { meshStatus: null } })
    expect(wrapper.findComponent(MeshScopes).props('api')).toBe(commsMeshApi)
    expect(wrapper.get('h2').text()).toBe('SCOPES')
    expect(wrapper.findComponent(MeshLiveLog).exists()).toBe(false)
  })

  it('draws the log’s legend for the map’s theme', async () => {
    useCommsStore().selectLayer('mesh')
    const wrapper = mount(CommsFilter, { props: { meshStatus: null } })
    const log = wrapper.getComponent(MeshLiveLog)
    useThemeStore().setMapTheme('light')
    await wrapper.vm.$nextTick()
    expect(log.props('ground')).toBe('bright')
    useThemeStore().setMapTheme('night')
    await wrapper.vm.$nextTick()
    expect(log.props('ground')).toBe('night')
  })

  it('shows the station list, not the log, for another layer', () => {
    useCommsStore().selectLayer('repeaters')
    const wrapper = mount(CommsFilter, { props: { meshStatus: null } })
    expect(wrapper.findComponent(MeshLiveLog).exists()).toBe(false)
  })
})
