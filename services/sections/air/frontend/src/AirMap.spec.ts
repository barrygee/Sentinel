import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick } from 'vue'

// ---- Shared mock state ----------------------------------------------------
// Populated by the mocked composables/components below so each test can drive
// the map lifecycle, connectivity changes and the user-location stream.
const shared = vi.hoisted(() => {
  return {
    emit: null as null | ((event: string, ...args: unknown[]) => void),
    connectivityCb: null as null | ((online: boolean) => void),
    // location ref + ctx-menu + marker are assigned inside the mock factories.
    locationRef: null as { value: { lon: number; lat: number } | null } | null,
    ctx: null as null | Record<string, ReturnType<typeof vi.fn>>,
    marker: null as null | Record<string, ReturnType<typeof vi.fn>>,
    startLocation: null as null | ReturnType<typeof vi.fn>,
  }
})

// Registry of every constructed control mock, keyed by a short name, so tests
// can assert wiring and invoke methods AirMap delegates to.
const controlMocks = vi.hoisted(() => {
  const instances: Record<string, Array<Record<string, unknown>>> = {}
  function make(name: string) {
    return class MockControl {
      args: unknown[]
      onAdd = vi.fn()
      onRemove = vi.fn()
      initLayers = vi.fn()
      applyVisibility = vi.fn()
      _initRings = vi.fn()
      reinit = vi.fn()
      handleConnectivityChange = vi.fn()
      syncToAdsb = vi.fn()
      selectByHex = vi.fn()
      setLocationAvailable = vi.fn()
      setOrigin = vi.fn()
      ringsVisible = false
      handleClickPublic = vi.fn()
      // Settings > Map Layers drives the layer controls through the store, so
      // the map syncs them via `visible`/`toggle`; names takes `setVisible`,
      // the ADS-B filters their hide setters, and the zones a zone list.
      visible = false
      toggle = vi.fn()
      namesVisible = false
      setHideGroundVehicles = vi.fn()
      // The ADS-B control's civil/military/all filter, driven from the store.
      _allHidden = false
      setAllHidden = vi.fn()
      setTypeFilter = vi.fn()
      setHideTowers = vi.fn()
      // Arrow or silhouette icons, driven from the store.
      setIconStyle = vi.fn()
      setAltitudeColouring = vi.fn()
      setZones = vi.fn()
      updateCenter = vi.fn()
      setVisible = vi.fn()
      setRadiusNm = vi.fn()
      destroy = vi.fn()
      renderAtTime = vi.fn()
      // TerrainToggleControl's own method, called by useOfflineTierRefresh
      // when the offline tiers version changes while showing the offline style.
      refreshTiles = vi.fn()
      constructor(...args: unknown[]) {
        this.args = args
        ;(instances[name] ||= []).push(this as unknown as Record<string, unknown>)
      }
    }
  }
  return { instances, make }
})

function last(name: string): Record<string, ReturnType<typeof vi.fn>> {
  const arr = controlMocks.instances[name]!
  return arr[arr.length - 1] as unknown as Record<string, ReturnType<typeof vi.fn>>
}

// The borders (and, on Space, roads) sync is its own composable with its own
// spec; here it is a spy so each test can check the groups this map asks for
// and that the map re-applies them after every style load.
const basemapLayerSync = vi.hoisted(() => ({
  apply: vi.fn(),
  groups: null as null | readonly string[],
  getMap: null as null | (() => unknown),
}))
vi.mock('@sentinel/map-kit/composables/useBasemapLayerSync', () => ({
  useBasemapLayerSync: (getMap: () => unknown, groups: readonly string[]) => {
    basemapLayerSync.getMap = getMap
    basemapLayerSync.groups = groups
    return { apply: basemapLayerSync.apply }
  },
}))

vi.mock('@sentinel/map-kit/controls/names/NamesToggleControl', () => ({
  NamesToggleControl: controlMocks.make('names'),
}))
vi.mock('@sentinel/map-kit/controls/roads/RoadsToggleControl', () => ({
  RoadsToggleControl: controlMocks.make('roads'),
}))
vi.mock('@sentinel/map-kit/controls/terrain/TerrainToggleControl', () => ({
  TerrainToggleControl: controlMocks.make('terrain'),
}))
vi.mock('@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl', () => ({
  SdrManagerSitesControl: controlMocks.make('sdrManagerSites'),
}))
vi.mock('./controls/range-rings/RangeRingsControl', () => ({
  RangeRingsControl: controlMocks.make('rangeRings'),
}))
vi.mock('./controls/overhead-zone/OverheadZoneControl', () => ({
  OverheadZoneControl: controlMocks.make('overheadZone'),
}))
vi.mock('./controls/adsb-labels/AdsbLabelsToggleControl', () => ({
  AdsbLabelsToggleControl: controlMocks.make('adsbLabels'),
}))
vi.mock('./controls/clear-overlays/ClearOverlaysControl', () => ({
  ClearOverlaysControl: controlMocks.make('clear'),
}))
vi.mock('./controls/airports/AirportsControl', () => ({
  AirportsToggleControl: controlMocks.make('airports'),
}))
vi.mock('./controls/military-bases/MilitaryBasesControl', () => ({
  MilitaryBasesToggleControl: controlMocks.make('mil'),
}))
vi.mock('./controls/aara/AaraControl', () => ({ AaraToggleControl: controlMocks.make('aara') }))
vi.mock('./controls/awacs/AwacControl', () => ({ AwacToggleControl: controlMocks.make('awacs') }))
vi.mock('./controls/adsb/AdsbLiveControl', () => ({
  AdsbLiveControl: controlMocks.make('adsb'),
}))

vi.mock('@sentinel/map-kit/UserLocationMarker', () => ({
  UserLocationMarker: class {
    addTo = vi.fn()
    remove = vi.fn()
    update = vi.fn()
    constructor() {
      shared.marker = this as unknown as Record<string, ReturnType<typeof vi.fn>>
    }
  },
}))

vi.mock('@sentinel/shell-api/composables/useConnectivity', () => ({
  useConnectivity: (cb: (online: boolean) => void) => {
    shared.connectivityCb = cb
  },
}))

vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref } = await import('vue')
  const location = ref<{ lon: number; lat: number } | null>(null)
  shared.locationRef = location as unknown as { value: { lon: number; lat: number } | null }
  // One spy for the module, not one per call: the composable is shared state in
  // the app, and more than one consumer asks for it here (AirMap itself, and
  // the overhead-alert zones) — a fresh spy per call would leave the test
  // asserting on whichever consumer happened to ask last.
  const start = vi.fn()
  shared.startLocation = start
  return { useUserLocation: () => ({ location, start }) }
})

vi.mock('@sentinel/map-kit/composables/useMapContextMenu', () => ({
  useMapContextMenu: () => {
    const ctx = { attach: vi.fn(), detach: vi.fn(), remove: vi.fn(), show: vi.fn() }
    shared.ctx = ctx
    return ctx
  },
}))

// MapLibreMap stub: captures `emit` so tests drive map-created / style-loaded.
const MapLibreMapStub = defineComponent({
  name: 'MapLibreMap',
  props: {
    styleUrl: { type: String, default: '' },
    center: { type: Array, default: () => [] },
    zoom: { type: Number, default: 0 },
    pitch: { type: Number, default: 0 },
    bearing: { type: Number, default: 0 },
  },
  emits: ['map-created', 'style-loaded', 'map-removed'],
  setup(_props, { emit }) {
    shared.emit = emit as (event: string, ...args: unknown[]) => void
    return () => h('div', { class: 'maplibre-stub' })
  },
})

import AirMap from './AirMap.vue'
import { absoluteSpriteTransform } from '@sentinel/map-kit/utils/mapStyle'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import { useAirStore } from './stores/air'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { getAircraftClickHandler } from './aircraftNotificationTarget'

/** Every style swap carries the MapLibre 6 sprite fix — see `setMapStyle`. */
const STYLE_OPTIONS = { transformStyle: absoluteSpriteTransform }

interface FakeMap {
  onceHandlers: Record<string, () => void>
  easeTo: ReturnType<typeof vi.fn>
  setStyle: ReturnType<typeof vi.fn>
  once: ReturnType<typeof vi.fn>
  getCenter: ReturnType<typeof vi.fn>
  getZoom: ReturnType<typeof vi.fn>
  getPitch: ReturnType<typeof vi.fn>
  getSource: ReturnType<typeof vi.fn>
}

function makeFakeMap(): FakeMap {
  const onceHandlers: Record<string, () => void> = {}
  return {
    onceHandlers,
    easeTo: vi.fn(),
    setStyle: vi.fn(),
    once: vi.fn((event: string, cb: () => void) => {
      onceHandlers[event] = cb
    }),
    getCenter: vi.fn(() => ({ lng: 1, lat: 2 })),
    getZoom: vi.fn(() => 7),
    getPitch: vi.fn(() => 30),
    // useOfflineTierRefresh's applyCurrentVersion() reads this on every style
    // load; no source in this fake style, so it's a no-op (returns undefined).
    getSource: vi.fn(() => undefined),
  }
}

function mountMap() {
  return mount(AirMap, { global: { stubs: { MapLibreMap: MapLibreMapStub } } })
}

// Bring the map fully online: create then style-load.
function bringUp(map: FakeMap): void {
  shared.emit!('map-created', map)
  shared.emit!('style-loaded', map)
}

enableAutoUnmount(afterEach)

describe('AirMap', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // The app starts off grid; these tests are about the online map unless
    // they say otherwise.
    useAppStore().setConnectivityMode('online')
    vi.clearAllMocks()
    for (const key of Object.keys(controlMocks.instances)) delete controlMocks.instances[key]
    if (shared.locationRef) shared.locationRef.value = null
    localStorage.clear()
    document.body.innerHTML = ''
    vi.stubGlobal('fetch', vi.fn())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  describe('style selection', () => {
    it('uses the online style URL when online and offline when offline', () => {
      const app = useAppStore()
      const wrapper = mountMap()
      expect(wrapper.findComponent(MapLibreMapStub).props('styleUrl')).toBe(
        '/assets/fiord-online.json',
      )
      app.connectivityMode = 'offgrid'
      // styleUrl is computed; re-read after Vue updates the prop binding.
      return nextTick().then(() => {
        expect(wrapper.findComponent(MapLibreMapStub).props('styleUrl')).toBe('/assets/fiord.json')
      })
    })
  })

  describe('map creation + style load', () => {
    it('shows the altitude bar until the setting turns it off', async () => {
      const wrapper = mountMap()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(true)
      useAirStore().setOverlay('altitudeColouring', false)
      await nextTick()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(false)
    })

    it('hides the altitude bar when the key is switched off, keeping the colouring', async () => {
      const wrapper = mountMap()
      const airStore = useAirStore()
      airStore.setOverlay('altitudeKey', false)
      await nextTick()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(false)
      expect(airStore.overlayStates.altitudeColouring).toBe(true)
      airStore.setOverlay('altitudeKey', true)
      await nextTick()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(true)
    })

    it('keeps the altitude bar hidden while colouring is off, even with the key on', async () => {
      // The key explains colours the map is not drawing, so it would mislead.
      const wrapper = mountMap()
      const airStore = useAirStore()
      airStore.setOverlay('altitudeColouring', false)
      await nextTick()
      expect(airStore.overlayStates.altitudeKey).toBe(true)
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(false)
    })

    it('hides the altitude bar on the NIGHT map, and brings it back after', async () => {
      // Everything is red under NIGHT, so a colour scale would explain nothing.
      const wrapper = mountMap()
      useThemeStore().setMapTheme('night')
      await nextTick()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(false)
      useThemeStore().setMapTheme('dark')
      await nextTick()
      expect(wrapper.findComponent({ name: 'AircraftAltitudeLegend' }).exists()).toBe(true)
    })

    it('draws the altitude bar for the map on screen', async () => {
      const wrapper = mountMap()
      useThemeStore().setMapTheme('light')
      await nextTick()
      const legend = wrapper.findComponent({ name: 'AircraftAltitudeLegend' })
      expect(legend.props('palette')).toBe('light')
    })

    it('wires the marker, location and context menu on map-created', () => {
      const map = makeFakeMap()
      mountMap()
      shared.emit!('map-created', map)
      expect(shared.startLocation).toHaveBeenCalled()
      expect(shared.marker!.addTo).toHaveBeenCalledWith(map)
      expect(shared.ctx!.attach).toHaveBeenCalledWith(map)
    })

    it('constructs and adds every control on style load', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      for (const name of [
        'adsb',
        'adsbLabels',
        'rangeRings',
        'roads',
        'names',
        'terrain',
        'airports',
        'mil',
        'aara',
        'awacs',
        'overheadZone',
      ]) {
        expect(controlMocks.instances[name]).toHaveLength(1)
        expect(last(name).onAdd).toHaveBeenCalledWith(map)
      }
    })

    it('ignores a second style load once controls exist', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      shared.emit!('style-loaded', map)
      // Still exactly one adsb control — the guard returned early.
      expect(controlMocks.instances.adsb).toHaveLength(1)
    })

    it('refreshes the offline basemap tiles and the terrain control when a download completes while offline', async () => {
      const app = useAppStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      app.connectivityMode = 'offgrid'
      await nextTick()
      const offlineMapsStore = useOfflineMapsStore()
      offlineMapsStore.status = {
        basemap_available: true,
        terrain_available: true,
        basemap_max_zoom: 14,
        terrain_max_zoom: 12,
        free_bytes: 0,
        used_bytes: 0,
        sources_configured: true,
        pmtiles_available: true,
        tiers_version: 'v1',
        avg_tile_bytes: { basemap: {}, terrain: {} },
      }
      await nextTick() // the first assignment (bootstrap) is skipped

      offlineMapsStore.status = { ...offlineMapsStore.status, tiers_version: 'v2' }
      await nextTick()

      expect(map.getSource).toHaveBeenCalledWith('openmaptiles')
      expect(last('terrain').refreshTiles).toHaveBeenCalledOnce()
    })

    it('runs a corrective style reload when connectivity changed before load', async () => {
      const app = useAppStore()
      const map = makeFakeMap()
      mountMap()
      shared.emit!('map-created', map) // records _currentStyleUrl as the online style
      app.connectivityMode = 'offgrid' // desired style is now offline
      await nextTick()
      shared.emit!('style-loaded', map)
      expect(map.setStyle).toHaveBeenCalledWith('/assets/fiord.json', STYLE_OPTIONS)
      // The post-reload style.load handler re-initialises every layer.
      map.onceHandlers['style.load']!()
      expect(last('adsb').initLayers).toHaveBeenCalled()
      expect(last('adsb').handleConnectivityChange).toHaveBeenCalled()
      expect(last('overheadZone').reinit).toHaveBeenCalled()
    })

    it('routes a registered aircraft click to the adsb control', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      getAircraftClickHandler()!('ABCDEF')
      expect(last('adsb').selectByHex).toHaveBeenCalledWith('ABCDEF')
    })

    it('wires the adsb label-sync callback through to the labels control', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      // The 7th AdsbLiveControl constructor arg is the label-sync callback.
      const adsbArgs = controlMocks.instances.adsb![0]!.args as unknown[]
      const syncLabels = adsbArgs[6] as (visible: boolean) => void
      syncLabels(true)
      expect(last('adsbLabels').syncToAdsb).toHaveBeenCalledWith(true)
    })

    it('exposes every control accessor after style load', () => {
      const map = makeFakeMap()
      const wrapper = mountMap()
      bringUp(map)
      const vm = wrapper.vm as unknown as Record<string, () => unknown>
      for (const accessor of [
        'getAdsbControl',
        'getAdsbLabels',
        'getRangeRings',
        'getRoadsControl',
        'getNamesControl',
        'getAirports',
        'getMilBases',
        'getAara',
        'getAwacs',
        'getClearControl',
      ]) {
        expect(vm[accessor]!()).not.toBeNull()
      }
    })
  })

  describe('connectivity changes', () => {
    it('does nothing when the map is not yet created', () => {
      mountMap()
      expect(() => shared.connectivityCb!(false)).not.toThrow()
    })

    it('updates adsb without a style reload when the style is already correct', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      shared.connectivityCb!(true) // already online → no setStyle
      expect(map.setStyle).not.toHaveBeenCalled()
      expect(last('adsb').handleConnectivityChange).toHaveBeenCalled()
    })

    it('follows the shared borders settings, re-applying them after every style load', async () => {
      const app = useAppStore()
      const map = makeFakeMap()
      basemapLayerSync.apply.mockClear()
      mountMap()
      expect(basemapLayerSync.groups).toEqual(['borders'])
      expect(basemapLayerSync.getMap!()).toBeNull()
      bringUp(map)
      expect(basemapLayerSync.getMap!()).toBe(map)
      expect(basemapLayerSync.apply).toHaveBeenCalledOnce()
      app.connectivityMode = 'offgrid'
      await nextTick()
      shared.connectivityCb!(false)
      map.onceHandlers['style.load']!()
      expect(basemapLayerSync.apply).toHaveBeenCalledTimes(2)
    })

    it('reloads the style and re-inits layers when connectivity flips', async () => {
      const app = useAppStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      // useConnectivity sets the store before it calls back, so the spec does
      // too — the style the map wants is derived from the store, not the arg.
      app.connectivityMode = 'offgrid'
      await nextTick()
      shared.connectivityCb!(false) // online → offline
      expect(map.setStyle).toHaveBeenCalledWith('/assets/fiord.json', STYLE_OPTIONS)
      map.onceHandlers['style.load']!()
      expect(last('roads').applyVisibility).toHaveBeenCalled()
      expect(last('terrain').initLayers).toHaveBeenCalled()
      expect(last('overheadZone').reinit).toHaveBeenCalled()
      expect(last('adsb').initLayers).toHaveBeenCalled()
    })
  })

  describe('following Settings > Map Layers', () => {
    it.each([
      ['airports', 'airports'],
      ['militaryBases', 'mil'],
      ['aara', 'aara'],
      ['awacs', 'awacs'],
    ] as const)('toggles the %s control when the store flag changes', async (flag, controlName) => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      const control = last(controlName)
      // These four default to on, so switching them off in Settings is the real
      // transition; the control still believes it is showing.
      ;(control as unknown as { visible: boolean }).visible = true

      air.setOverlay(flag, false)
      await nextTick()

      expect(control.toggle).toHaveBeenCalledOnce()
    })

    it.each(['civil', 'mil'] as const)(
      'pushes the %s ADS-B type filter onto the control and asks the list to re-filter',
      async (mode) => {
        const air = useAirStore()
        const map = makeFakeMap()
        mountMap()
        bringUp(map)
        const control = last('adsb')
        const onFilterChange = vi.fn()
        document.addEventListener('adsb-filter-change', onFilterChange)

        air.setAdsbTypeFilter(mode)
        await nextTick()

        expect(control.setTypeFilter).toHaveBeenCalledWith(mode)
        expect(onFilterChange).toHaveBeenCalledOnce()
        document.removeEventListener('adsb-filter-change', onFilterChange)
      },
    )

    it('pushes ALL back onto the control when the operator widens the filter again', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      const control = last('adsb')

      air.setAdsbTypeFilter('mil')
      await nextTick()
      air.setAdsbTypeFilter('all')
      await nextTick()

      expect(control.setTypeFilter).toHaveBeenLastCalledWith('all')
    })

    it('un-hides the layer first when every aircraft was hidden', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      const control = last('adsb')
      ;(control as unknown as { _allHidden: boolean })._allHidden = true

      air.setAdsbTypeFilter('mil')
      await nextTick()

      expect(control.setAllHidden).toHaveBeenCalledWith(false)
      expect(control.setTypeFilter).toHaveBeenCalledWith('mil')
    })

    it('leaves the hidden flag alone when the layer is already showing', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      const control = last('adsb')

      air.setAdsbTypeFilter('civil')
      await nextTick()

      expect(control.setAllHidden).not.toHaveBeenCalled()
    })

    it('ignores a filter change made before the map has built its controls', async () => {
      const air = useAirStore()
      mountMap()
      air.setAdsbTypeFilter('mil')
      await expect(nextTick()).resolves.toBeUndefined()
      expect(controlMocks.instances.adsb).toBeUndefined()
    })

    it('leaves a control that already agrees alone', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      const control = last('airports')
      // A rail click has already written the store, so the sync must not undo it.
      ;(control as unknown as { visible: boolean }).visible = false

      air.setOverlay('airports', false)
      await nextTick()

      expect(control.toggle).not.toHaveBeenCalled()
    })

    it('toggles the rings when the store flag changes', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      last('rangeRings').handleClickPublic.mockClear()

      air.setOverlay('rangeRings', true)
      await nextTick()

      expect(last('rangeRings').handleClickPublic).toHaveBeenCalledOnce()
    })

    it('leaves the rings alone when the control already agrees', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      ;(last('rangeRings') as unknown as { ringsVisible: boolean }).ringsVisible = true
      last('rangeRings').handleClickPublic.mockClear()

      air.setOverlay('rangeRings', true)
      await nextTick()

      expect(last('rangeRings').handleClickPublic).not.toHaveBeenCalled()
    })

    it('ignores a store change that lands before the controls exist', async () => {
      const air = useAirStore()
      mountMap() // mounted, but no style load yet — no controls
      await expect(
        (async () => {
          air.setOverlay('rangeRings', true)
          await nextTick()
        })(),
      ).resolves.not.toThrow()
    })

    it('seeds the ADS-B filters from the store as the control is built', () => {
      const air = useAirStore()
      air.setOverlay('groundVehicles', false)
      air.setOverlay('towers', true)
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      // The store holds them as "shown"; the control takes "hide".
      expect(last('adsb').setHideGroundVehicles).toHaveBeenCalledWith(true)
      expect(last('adsb').setHideTowers).toHaveBeenCalledWith(false)
    })

    it('switches the ADS-B icons when the icon style changes', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      air.setAircraftIconStyle('silhouette')
      await nextTick()

      expect(last('adsb').setIconStyle).toHaveBeenCalledWith('silhouette')
    })

    it('passes the altitude colouring setting to the ADS-B control', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      air.overlayStates.altitudeColouring = false
      await nextTick()

      expect(last('adsb').setAltitudeColouring).toHaveBeenCalledWith(false)
    })

    it('turns altitude colouring off on the ADS-B control under NIGHT', async () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      useThemeStore().setMapTheme('night')
      await nextTick()

      expect(last('adsb').setAltitudeColouring).toHaveBeenLastCalledWith(false)
      // The operator's switch is untouched, so leaving NIGHT restores colours.
      expect(useAirStore().overlayStates.altitudeColouring).toBe(true)
      useThemeStore().setMapTheme('dark')
      await nextTick()
      expect(last('adsb').setAltitudeColouring).toHaveBeenLastCalledWith(true)
    })

    it('builds the ADS-B control uncoloured when the map opens on NIGHT', () => {
      useThemeStore().setMapTheme('night')
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      expect(last('adsb').setAltitudeColouring).toHaveBeenCalledWith(false)
    })

    it('ignores an altitude colouring change before the ADS-B control exists', async () => {
      const air = useAirStore()
      mountMap()
      air.overlayStates.altitudeColouring = false
      await nextTick()
      expect(controlMocks.instances.adsb).toBeUndefined()
    })

    it('ignores an icon style change that lands before the ADS-B control exists', async () => {
      const air = useAirStore()
      mountMap()
      air.setAircraftIconStyle('silhouette')
      await nextTick()
      expect(controlMocks.instances.adsb).toBeUndefined()
    })

    it.each([
      ['groundVehicles', 'setHideGroundVehicles'],
      ['towers', 'setHideTowers'],
    ] as const)('inverts %s onto the ADS-B filter when it changes', async (flag, method) => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      last('adsb')[method]!.mockClear()

      air.setOverlay(flag, false)
      await nextTick()

      expect(last('adsb')[method]).toHaveBeenCalledWith(true)
    })

    it('pushes a place-names change onto the shared control', async () => {
      const basemap = useBasemapStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      basemap.setLayer('names', !basemap.layers.names)
      await nextTick()

      expect(last('names').setVisible).toHaveBeenCalledWith(basemap.layers.names)
    })

    it('pushes a roads change onto the shared control', async () => {
      const basemap = useBasemapStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      basemap.setLayer('roads', !basemap.layers.roads)
      await nextTick()

      expect(last('roads').setVisible).toHaveBeenCalledWith(basemap.layers.roads)
    })

    it('pushes a terrain change onto the shared control', async () => {
      const basemap = useBasemapStore()
      const map = makeFakeMap()
      mountMap()
      bringUp(map)

      basemap.setLayer('terrain', true)
      await nextTick()

      expect(last('terrain').setVisible).toHaveBeenCalledWith(true)
    })
  })

  describe('overhead alert zones', () => {
    it('seeds the zones from the alert locations already configured', () => {
      const air = useAirStore()
      air.setOverheadAlert('user', { civil: true, radiusNm: 12 })
      const map = makeFakeMap()
      mountMap()
      shared.locationRef!.value = { lon: 3, lat: 4 }
      shared.emit!('map-created', map)
      shared.emit!('style-loaded', map)
      // Built with the zones that already resolve, so the first paint after a
      // style load is not a frame behind.
      const zoneArgs = controlMocks.instances.overheadZone![0]!.args as unknown[]
      expect(zoneArgs[0]).toEqual([
        expect.objectContaining({ lon: 3, lat: 4, radiusNm: 12, civil: true }),
      ])
    })

    it('redraws when an alert location is switched on', async () => {
      const air = useAirStore()
      const map = makeFakeMap()
      mountMap()
      shared.locationRef!.value = { lon: 3, lat: 4 }
      bringUp(map)
      last('overheadZone').setZones.mockClear()

      air.setOverheadAlert('user', { mil: true })
      await nextTick()

      expect(last('overheadZone').setZones).toHaveBeenCalledWith([
        expect.objectContaining({ lon: 3, lat: 4, mil: true }),
      ])
    })

    it('draws nothing while every location is switched off', async () => {
      const map = makeFakeMap()
      mountMap()
      shared.locationRef!.value = { lon: 3, lat: 4 }
      bringUp(map)
      last('overheadZone').setZones.mockClear()

      // A location with neither class enabled is not watched, so it has no zone.
      useAirStore().setOverheadAlert('user', { civil: false, mil: false })
      await nextTick()

      expect(last('overheadZone').setZones).not.toHaveBeenCalledWith([
        expect.objectContaining({ lon: 3 }),
      ])
    })
  })

  describe('user location visuals', () => {
    it('clears the marker when the location is lost', async () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      // Establish a fix first (controls are created on style load, after the
      // immediate watch run), then drop it to exercise the clear path.
      shared.locationRef!.value = { lon: 5, lat: 10 }
      await nextTick()
      shared.marker!.remove.mockClear()
      last('rangeRings').setOrigin.mockClear()
      last('overheadZone').setZones.mockClear()
      shared.locationRef!.value = null
      await nextTick()
      expect(shared.marker!.remove).toHaveBeenCalled()
      // The rings follow the ring origin, which defaults to the operator — so
      // losing the fix resolves it to null and hides them.
      expect(last('rangeRings').setOrigin).toHaveBeenCalledWith(null)
      // The operator's own alert location goes with the fix, so its zone does too.
      expect(last('overheadZone').setZones).toHaveBeenCalledWith([])
    })

    it('updates the ring centre, marker and zones when a fix arrives', async () => {
      const air = useAirStore()
      air.setOverheadAlert('user', { civil: true })
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      shared.locationRef!.value = { lon: 5, lat: 10 }
      await nextTick()
      expect(last('rangeRings').setOrigin).toHaveBeenCalledWith(
        expect.objectContaining({ longitude: 5, latitude: 10, kind: 'user' }),
      )
      expect(shared.marker!.update).toHaveBeenCalledWith(5, 10)
      expect(last('overheadZone').setZones).toHaveBeenLastCalledWith([
        expect.objectContaining({ lon: 5, lat: 10, civil: true }),
      ])
    })

    it('drops the marker on the userLocationCleared window event', () => {
      const map = makeFakeMap()
      mountMap()
      bringUp(map)
      shared.marker!.remove.mockClear()
      window.dispatchEvent(new CustomEvent('sentinel:userLocationCleared'))
      // Deterministic even if the location watcher already ran with a stale
      // localStorage seed on reload.
      expect(shared.marker!.remove).toHaveBeenCalled()
    })

    it('hands the SDR Manager markers the operator position, and null without one', () => {
      const map = makeFakeMap()
      mountMap()
      shared.locationRef!.value = { lon: 3, lat: 4 }
      bringUp(map)
      const options = (
        controlMocks.instances.sdrManagerSites![0]!.args as [
          unknown,
          unknown,
          { getUserLocation: () => unknown },
        ]
      )[2]
      expect(options.getUserLocation()).toEqual([3, 4])

      shared.locationRef!.value = null
      expect(options.getUserLocation()).toBeNull()
    })
  })

  describe('the flat map', () => {
    it('reports 3D as off: the view was removed from the map options', () => {
      const map = makeFakeMap()
      const wrapper = mountMap()
      bringUp(map)
      const vm = wrapper.vm as unknown as {
        is3DActive: () => boolean
        getTargetPitch: () => number
      }
      // The readers that still ask (ADS-B labels, base extrusions) always get a
      // flat answer, and a stored `sentinel_3d` flag is deliberately ignored.
      expect(vm.is3DActive()).toBe(false)
      expect(vm.getTargetPitch()).toBe(0)
    })

    it('getMap returns the live map instance', () => {
      const map = makeFakeMap()
      const wrapper = mountMap()
      shared.emit!('map-created', map)
      expect((wrapper.vm as unknown as { getMap: () => unknown }).getMap()).toBe(map)
    })
  })

  describe('teardown', () => {
    it('saves map state and removes every control on unmount', async () => {
      const air = useAirStore()
      const saveSpy = vi.spyOn(air, 'saveMapState')
      const map = makeFakeMap()
      const wrapper = mountMap()
      bringUp(map)
      wrapper.unmount()
      expect(shared.ctx!.detach).toHaveBeenCalledWith(map)
      expect(saveSpy).toHaveBeenCalledWith([1, 2], 7, 30)
      expect(last('adsb').onRemove).toHaveBeenCalled()
      expect(last('terrain').onRemove).toHaveBeenCalled()
      expect(last('overheadZone').onRemove).toHaveBeenCalled()
    })

    it('clears the aircraft click handler on unmount so alerts route to /air/', () => {
      const map = makeFakeMap()
      const wrapper = mountMap()
      bringUp(map)
      expect(getAircraftClickHandler()).not.toBeNull()
      wrapper.unmount()
      // A stale handler would call selectByHex on a torn-down control and
      // silently no-op; null makes NotificationsPanel route to /air/ instead.
      expect(getAircraftClickHandler()).toBeNull()
    })

    it('skips saving state when no map was ever created', () => {
      const air = useAirStore()
      const saveSpy = vi.spyOn(air, 'saveMapState')
      const wrapper = mountMap()
      wrapper.unmount()
      expect(saveSpy).not.toHaveBeenCalled()
      expect(shared.ctx!.detach).toHaveBeenCalledWith(null)
    })
  })
})
