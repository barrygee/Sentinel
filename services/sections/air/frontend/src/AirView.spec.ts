import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, onMounted } from 'vue'
import { axe } from 'jest-axe'
import AirView from './AirView.vue'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import type { OfflineMapStatus } from '@sentinel/shell-api/services/offlineMapsApi'

// ---- Child stubs ----------------------------------------------------------
// AirView only reaches into AirMap (control accessors) and AirFilter
// (focus/expandAirport). The remaining children are inert placeholders.

const adsbControl = { id: 'adsb' }
const airportsControl = { id: 'airports' }
const milBasesControl = { id: 'mil' }
const mapObject = { id: 'map' }

let adsbGetter: ReturnType<typeof vi.fn>
let airportsGetter: ReturnType<typeof vi.fn>
let milBasesGetter: ReturnType<typeof vi.fn>

// Full AirMap stub exposing the control accessors AirView.syncControls reads.
function makeAirMapStub() {
  adsbGetter = vi.fn(() => adsbControl)
  airportsGetter = vi.fn(() => airportsControl)
  milBasesGetter = vi.fn(() => milBasesControl)
  return defineComponent({
    name: 'AirMap',
    setup(_props, { expose }) {
      expose({
        getAdsbControl: adsbGetter,
        getAirports: airportsGetter,
        getMilBases: milBasesGetter,
        getMap: () => mapObject,
      })
      return () => h('div', { class: 'air-map-stub' })
    },
  })
}

// Bare AirMap stub: exposes no accessors, so the optional-call short-circuits to null.
const BareAirMapStub = defineComponent({
  name: 'AirMap',
  setup(_props, { expose }) {
    expose({})
    return () => h('div', { class: 'air-map-bare-stub' })
  },
})

// AirSideMenu stub reads props.mapRef.current so the airMapProxy getter is exercised.
const AirSideMenuStub = defineComponent({
  name: 'AirSideMenu',
  props: { mapRef: { type: Object, required: true } },
  setup(props) {
    return () => h('div', { class: 'side-menu-stub' }, String(!!props.mapRef.current))
  },
})

let focusSpy: ReturnType<typeof vi.fn>
let expandAirportSpy: ReturnType<typeof vi.fn>
let expandAircraftSpy: ReturnType<typeof vi.fn>
let expandMilitaryBaseSpy: ReturnType<typeof vi.fn>

// Captures the result of the get-map prop arrow so line 12's accessor is exercised.
let lastGetMapResult: unknown
const AirFilterStub = defineComponent({
  name: 'AirFilter',
  props: { getMap: { type: Function, default: undefined } },
  setup(props, { expose }) {
    focusSpy = vi.fn()
    expandAirportSpy = vi.fn()
    expandAircraftSpy = vi.fn()
    expandMilitaryBaseSpy = vi.fn()
    // Resolve once mounted, by which point AirView's airMapRef is populated.
    onMounted(() => {
      lastGetMapResult = props.getMap?.()
    })
    expose({
      focus: focusSpy,
      expandAirport: expandAirportSpy,
      expandAircraft: expandAircraftSpy,
      expandMilitaryBase: expandMilitaryBaseSpy,
    })
    return () => h('div', { class: 'air-filter-stub' })
  },
})

function teleportTargets(): void {
  const search = document.createElement('div')
  search.id = 'msb-pane-search'
  document.body.append(search)
}

function mountView(airMapStub = makeAirMapStub()) {
  return mount(AirView, {
    global: {
      stubs: {
        AirMap: airMapStub,
        AirSideMenu: AirSideMenuStub,
        AirFilter: AirFilterStub,
      },
    },
  })
}

/** Map tiles in the shared offline-maps store, as its status fetch would leave
 *  them: `null` = the first request hasn't finished yet. */
function setMapTiles(available: boolean | null): void {
  const store = useOfflineMapsStore()
  store.status = available === null ? null : ({ basemap_available: available } as OfflineMapStatus)
  store.statusChecked = available !== null
}

enableAutoUnmount(afterEach)

describe('AirView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setMapTiles(true)
    document.body.innerHTML = ''
  })

  describe('teleport targets', () => {
    it('teleports AirFilter into the search pane once it exists', () => {
      teleportTargets()
      mountView()
      // useSidebarPaneTarget('search') resolves synchronously since the pane
      // already exists, so the Teleport is active on first render.
      expect(document.querySelector('#msb-pane-search .air-filter-stub')).not.toBeNull()
    })

    it('does not teleport until the sidebar panes appear', () => {
      // No teleportTargets() call: MapSidebar hasn't rendered its panes yet,
      // so the Teleport stays gated off (v-if="searchPaneReady") — AirFilter
      // never mounts, and nothing throws.
      expect(() => mountView()).not.toThrow()
      expect(document.querySelector('.air-filter-stub')).toBeNull()
    })
  })

  describe('syncControls', () => {
    it('pulls control instances from AirMap on adsb-data-update', async () => {
      teleportTargets()
      mountView()
      // The get-map prop resolves through AirMap.getMap().
      expect(lastGetMapResult).toBe(mapObject)
      document.dispatchEvent(new CustomEvent('adsb-data-update'))
      expect(adsbGetter).toHaveBeenCalled()
      expect(airportsGetter).toHaveBeenCalled()
      expect(milBasesGetter).toHaveBeenCalled()
    })

    it('falls back to null when AirMap exposes no accessors', () => {
      teleportTargets()
      mountView(BareAirMapStub)
      // Missing accessors short-circuit the get-map arrow to null.
      expect(lastGetMapResult).toBeNull()
      // …and the data-update handler must not throw.
      expect(() => document.dispatchEvent(new CustomEvent('adsb-data-update'))).not.toThrow()
    })
  })

  describe('keyboard + document events', () => {
    it('focuses the filter on Ctrl+F and prevents default', () => {
      teleportTargets()
      mountView()
      const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true })
      const preventSpy = vi.spyOn(event, 'preventDefault')
      document.dispatchEvent(event)
      expect(preventSpy).toHaveBeenCalled()
      expect(focusSpy).toHaveBeenCalled()
    })

    it('focuses the filter on Cmd+F', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', metaKey: true }))
      expect(focusSpy).toHaveBeenCalled()
    })

    it('ignores f without a modifier and other modified keys', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true }))
      expect(focusSpy).not.toHaveBeenCalled()
    })

    it('focuses the filter on air-open-search and air-open-filter', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-search'))
      document.dispatchEvent(new CustomEvent('air-open-filter'))
      expect(focusSpy).toHaveBeenCalledTimes(2)
    })

    it('expands the airport accordion on air-open-airport with an icao', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-airport', { detail: { icao: 'EGLL' } }))
      expect(expandAirportSpy).toHaveBeenCalledWith('EGLL')
    })

    it('ignores air-open-airport without an icao', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-airport', { detail: {} }))
      document.dispatchEvent(new CustomEvent('air-open-airport'))
      expect(expandAirportSpy).not.toHaveBeenCalled()
    })

    it('expands the base accordion on air-open-military-base with a name', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(
        new CustomEvent('air-open-military-base', { detail: { name: 'RAF Coningsby' } }),
      )
      expect(expandMilitaryBaseSpy).toHaveBeenCalledWith('RAF Coningsby')
      expect(expandAirportSpy).not.toHaveBeenCalled()
    })

    it('ignores air-open-military-base without a name', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-military-base', { detail: {} }))
      document.dispatchEvent(new CustomEvent('air-open-military-base'))
      expect(expandMilitaryBaseSpy).not.toHaveBeenCalled()
    })

    it('expands the aircraft accordion on air-open-aircraft with a hex', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-aircraft', { detail: { hex: 'abc123' } }))
      expect(expandAircraftSpy).toHaveBeenCalledWith('abc123')
    })

    it('ignores air-open-aircraft without a hex', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('air-open-aircraft', { detail: {} }))
      document.dispatchEvent(new CustomEvent('air-open-aircraft'))
      expect(expandAircraftSpy).not.toHaveBeenCalled()
    })
  })

  it('has no accessibility violations', async () => {
    teleportTargets()
    const wrapper = mountView()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })

  it('exposes a single screen-reader heading for the view', () => {
    const wrapper = mountView()
    const heading = wrapper.find('h1')
    expect(heading.exists()).toBe(true)
    expect(heading.classes()).toContain('sr-only')
    expect(heading.text()).toBe('Air — live aircraft tracking')
  })
})

describe('AirView — map tiles', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
  })

  it('mounts nothing of the section, only a plain cover, until the tile status answers', () => {
    setMapTiles(null)
    const wrapper = mountView()
    expect(wrapper.find('.section-checking-cover').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'AirMap' }).exists()).toBe(false)
  })

  it('shows only the map-tiles card, with no map behind it, when there are no tiles', () => {
    setMapTiles(false)
    const wrapper = mountView()
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No map tiles downloaded.')
    expect(wrapper.findComponent({ name: 'AirMap' }).exists()).toBe(false)
  })
})
