/* eslint-disable vue/require-prop-types -- this spec's stub components stand in
   for CommsView's children and take untyped capture props. */
import { DEFAULT_MESH_LABEL_FIELDS } from '@sentinel/meshcore/map/meshLabel'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { provideFakeRadio } from '@sentinel/shell-api/testing/fakeRadio'
import { defineComponent, h, nextTick } from 'vue'
import { axe } from 'jest-axe'

// ---- Shared mock state ----------------------------------------------------
const shared = vi.hoisted(() => ({
  emit: null as null | ((event: string, ...args: unknown[]) => void),
}))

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

// Right-click "set my location" menu — spy on attach/detach.
const ctxMenuSpies = vi.hoisted(() => ({
  attach: vi.fn(),
  detach: vi.fn(),
  remove: vi.fn(),
  show: vi.fn(),
}))
// The world outline has its own spec; here it is a spy, so the tests see when
// this map asks for it, and which map it would draw on.
const worldOutline = vi.hoisted(() => ({
  load: vi.fn(),
  onStyleLoaded: vi.fn(),
  onStyleReplaced: vi.fn(),
  getMap: null as null | (() => unknown),
}))
vi.mock('@sentinel/map-kit/composables/useWorldOutline', () => ({
  useWorldOutline: (getMap: () => unknown) => {
    worldOutline.getMap = getMap
    return worldOutline
  },
}))
vi.mock('@sentinel/map-kit/composables/useMapContextMenu', () => ({
  useMapContextMenu: () => ctxMenuSpies,
}))

// User location: a controllable ref + `start` spy.
const locationState = vi.hoisted(() => ({
  location: null as null | { value: { lat: number; lon: number; accuracy: number } | null },
  start: vi.fn(),
}))
vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref: vueRef } = await import('vue')
  locationState.location = vueRef(null)
  return {
    useUserLocation: () => ({ location: locationState.location, start: locationState.start }),
  }
})

// UserLocationMarker: spy on its map methods (a class so it can be `new`-ed).
const markerSpies = vi.hoisted(() => ({
  addTo: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  setHidden: vi.fn(),
  setDetails: vi.fn(),
}))
vi.mock('@sentinel/map-kit/UserLocationMarker', () => ({
  UserLocationMarker: class {
    addTo = markerSpies.addTo
    update = markerSpies.update
    remove = markerSpies.remove
    // Borrowed by SdrManagerSitesControl, which hides this marker while one of its
    // counts stands for the operator's position, and gives it this machine's tag.
    setHidden = markerSpies.setHidden
    setDetails = markerSpies.setDetails
  },
}))

// The map feature controls are initialised via onAdd; mock them so no real
// maplibre layers are touched (they have their own specs).
const ringsSpies = vi.hoisted(() => ({
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  handleClickPublic: vi.fn(),
  updateCenter: vi.fn(),
  setLocationAvailable: vi.fn(),
  setOrigin: vi.fn(),
  initRings: vi.fn(),
  visible: false,
}))
vi.mock('@sentinel/map-kit/controls/range-rings/CommsRangeRingsControl', () => ({
  CommsRangeRingsControl: class {
    onAdd = ringsSpies.onAdd
    onRemove = ringsSpies.onRemove
    handleClickPublic = ringsSpies.handleClickPublic
    updateCenter = ringsSpies.updateCenter
    setLocationAvailable = ringsSpies.setLocationAvailable
    setOrigin = ringsSpies.setOrigin
    _initRings = ringsSpies.initRings
    get visible() {
      return ringsSpies.visible
    }
  },
}))
// The coordinate grid control: its own drawing is covered in map-kit; here only
// that the view creates, drives and tears it down.
const gridSpies = vi.hoisted(() => ({
  construct: vi.fn(),
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  setGridSystem: vi.fn(),
  setUserPosition: vi.fn(),
  initLayers: vi.fn(),
}))
vi.mock('@sentinel/map-kit/controls/coordinate-grid/CoordinateGridControl', () => ({
  CoordinateGridControl: class {
    constructor(...args: unknown[]) {
      gridSpies.construct(...args)
    }
    onAdd = gridSpies.onAdd
    onRemove = gridSpies.onRemove
    setGridSystem = gridSpies.setGridSystem
    setUserPosition = gridSpies.setUserPosition
    initLayers = gridSpies.initLayers
  },
}))
// The mesh's layers draw their symbols on a canvas, which jsdom lacks.
const meshLayerSpies = vi.hoisted(() => ({
  use: vi.fn(),
  onStyleLoaded: vi.fn(),
  detach: vi.fn(),
}))
vi.mock('@sentinel/meshcore/composables/useMeshMapLayers', () => ({
  useMeshMapLayers: (options: unknown) => {
    meshLayerSpies.use(options)
    return { onStyleLoaded: meshLayerSpies.onStyleLoaded, detach: meshLayerSpies.detach }
  },
}))
const openMeshLiveStream = vi.hoisted(() => vi.fn())
vi.mock('@sentinel/meshcore/api/meshLiveStream', () => ({ openMeshLiveStream }))
const aprsSpies = vi.hoisted(() => ({
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  handleClickPublic: vi.fn(),
  setVisible: vi.fn(),
}))
// The real control owns APRS visibility on the comms store (so the map and the
// side panel's list can't disagree); the stub mirrors that, since the view's
// active-state prop now reads the store rather than a local ref.
vi.mock('./controls/aprs/AprsStationsControl', () => ({
  AprsStationsControl: class {
    private _store: { aprsLayerVisible: boolean; setAprsLayerVisible: (v: boolean) => void }
    constructor(store: { aprsLayerVisible: boolean; setAprsLayerVisible: (v: boolean) => void }) {
      this._store = store
    }
    onAdd = aprsSpies.onAdd
    onRemove = aprsSpies.onRemove
    handleClickPublic = (...args: unknown[]) => {
      this._store.setAprsLayerVisible(!this._store.aprsLayerVisible)
      return aprsSpies.handleClickPublic(...args)
    }
    setVisible = (visible: boolean) => {
      this._store.setAprsLayerVisible(visible)
      return aprsSpies.setVisible(visible)
    }
  },
}))

const repeatersSpies = vi.hoisted(() => ({
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  handleClickPublic: vi.fn(),
  setVisible: vi.fn(),
}))
// The UK repeater directory layer, added with the same store-owned visibility
// contract as APRS: the control writes the comms store's flag so
// the map and the FILTER pane's REPEATERS list can never disagree.
const routeLayerSpies = vi.hoisted(() => ({
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  initLayers: vi.fn(),
}))
vi.mock('./controls/aprs-routes/AprsRouteLayers', () => ({
  AprsRouteLayers: class {
    onAdd = routeLayerSpies.onAdd
    onRemove = routeLayerSpies.onRemove
    initLayers = routeLayerSpies.initLayers
  },
}))

vi.mock('./controls/repeaters/RepeatersControl', () => ({
  REPEATER_LOCATE_EVENT: 'comms-locate-repeater',
  RepeatersControl: class {
    private _store: {
      repeatersLayerVisible: boolean
      setRepeatersLayerVisible: (visible: boolean) => void
    }
    constructor(store: {
      repeatersLayerVisible: boolean
      setRepeatersLayerVisible: (visible: boolean) => void
    }) {
      this._store = store
    }
    onAdd = repeatersSpies.onAdd
    onRemove = repeatersSpies.onRemove
    handleClickPublic = (...args: unknown[]) => {
      this._store.setRepeatersLayerVisible(!this._store.repeatersLayerVisible)
      return repeatersSpies.handleClickPublic(...args)
    }
    setVisible = (visible: boolean) => {
      this._store.setRepeatersLayerVisible(visible)
      return repeatersSpies.setVisible(visible)
    }
  },
}))

// The shared base-map layer controls (location names / roads). Mocked for the same
// reason as the others — they own real maplibre layer visibility and have their
// own specs — but each keeps the basemap store wired up, since the side menu
// reads its active state straight off that store rather than from a prop.
const namesSpies = vi.hoisted(() => ({
  setVisible: vi.fn(),
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  handleClickPublic: vi.fn(),
  applyVisibility: vi.fn(),
}))
vi.mock('@sentinel/map-kit/controls/names/NamesToggleControl', () => ({
  NamesToggleControl: class {
    private _store: {
      setLayer: (key: string, visible: boolean) => void
      layers: { names: boolean }
    }
    constructor(store: {
      setLayer: (key: string, visible: boolean) => void
      layers: { names: boolean }
    }) {
      this._store = store
    }
    onAdd = namesSpies.onAdd
    onRemove = namesSpies.onRemove
    applyVisibility = namesSpies.applyVisibility
    setVisible = namesSpies.setVisible
    handleClickPublic = (...args: unknown[]) => {
      this._store.setLayer('names', !this._store.layers.names)
      return namesSpies.handleClickPublic(...args)
    }
  },
}))
const roadsSpies = vi.hoisted(() => ({
  onAdd: vi.fn(),
  onRemove: vi.fn(),
  handleClickPublic: vi.fn(),
  applyVisibility: vi.fn(),
  setVisible: vi.fn(),
}))
vi.mock('@sentinel/map-kit/controls/roads/RoadsToggleControl', () => ({
  RoadsToggleControl: class {
    private _store: {
      setLayer: (key: string, visible: boolean) => void
      layers: { roads: boolean }
    }
    constructor(store: {
      setLayer: (key: string, visible: boolean) => void
      layers: { roads: boolean }
    }) {
      this._store = store
    }
    onAdd = roadsSpies.onAdd
    onRemove = roadsSpies.onRemove
    applyVisibility = roadsSpies.applyVisibility
    setVisible = roadsSpies.setVisible
    handleClickPublic = (...args: unknown[]) => {
      this._store.setLayer('roads', !this._store.layers.roads)
      return roadsSpies.handleClickPublic(...args)
    }
  },
}))

const MapLibreMapStub = defineComponent({
  name: 'MapLibreMap',
  props: {
    styleUrl: { type: String, default: '' },
    center: { type: Array, default: () => [] },
    zoom: { type: Number, default: 0 },
  },
  emits: ['map-created', 'style-loaded'],
  setup(_props, { emit }) {
    shared.emit = emit as (event: string, ...args: unknown[]) => void
    return () => h('div', { class: 'maplibre-stub' })
  },
})

// Capture the props CommsView passes to the side menu so the handlers can be
// invoked and the active-state props asserted.
let sideMenuProps: Record<string, unknown> | null = null
const CommsSideMenuStub = defineComponent({
  name: 'CommsSideMenu',
  // The data-layer and place-name toggles left the rail with the repeater
  // feature: layers are now chosen from the sidebar's FILTER sub-tabs and
  // Settings › COMMS › Map Layers, so only navigation props remain.
  props: [
    'zoomIn',
    'zoomOut',
    'goToLocation',
    'toggleRangeRings',
    'rangeRingsActive',
    'selectGrid',
    'selectedGrid',
    'userPosition',
    'locationActive',
  ],
  setup(props) {
    sideMenuProps = props as unknown as Record<string, unknown>
    return () => h('div', { class: 'comms-side-menu-stub' })
  },
})

import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'
import CommsView from './CommsView.vue'
import { absoluteSpriteTransform } from '@sentinel/map-kit/utils/mapStyle'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { MESH_LAYER_IDS } from '@sentinel/meshcore/map/meshLayerIds'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import { useMeshStore } from '@sentinel/meshcore/stores/meshStore'
import { commsMapCoveredEdges } from './composables/useMeshMapReveal'
import { useCommsStore } from './stores/comms'
import { useRepeatersStore } from './stores/repeaters'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import type { OfflineMapStatus } from '@sentinel/shell-api/services/offlineMapsApi'

/** Every style swap carries the MapLibre 6 sprite fix — see `setMapStyle`. */
const STYLE_OPTIONS = { transformStyle: absoluteSpriteTransform }

const DEFAULT_STYLE = '/assets/mint.json'
const LIGHT_STYLE = '/assets/osm-light.json'

function makeFakeMap() {
  const container = document.createElement('div')
  return {
    setStyle: vi.fn(),
    getContainer: () => container,
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    flyTo: vi.fn(),
    getZoom: vi.fn(() => 6),
    getCenter: vi.fn(() => ({ lng: 1, lat: 51 })),
    // Map-movement hooks + projection: the APRS and SDR-host-site controls
    // regroup their markers whenever a movement settles.
    on: vi.fn(),
    off: vi.fn(),
    project: vi.fn(() => ({ x: 0, y: 0 })),
    easeTo: vi.fn(),
    // The shared location-names/roads controls query and restyle base-map layers.
    isStyleLoaded: vi.fn(() => true),
    once: vi.fn(),
    getLayer: vi.fn(() => undefined),
    setLayoutProperty: vi.fn(),
    // The repeaters control reads the viewport bounds on every render.
    getBounds: vi.fn(() => ({
      getWest: () => -2,
      getSouth: () => 53,
      getEast: () => -1,
      getNorth: () => 55,
      getSouthWest: () => ({ lng: -2, lat: 53 }),
      getNorthEast: () => ({ lng: -1, lat: 55 }),
    })),
    _container: container,
    // useOfflineTierRefresh's applyCurrentVersion() reads this on every style
    // load; no source in this fake style, so it's a no-op (returns undefined).
    getSource: vi.fn(() => undefined),
  }
}

const CommsFilterStub = defineComponent({
  name: 'CommsFilterStub',
  setup: () => () => h('div', { class: 'comms-filter-stub' }),
})

/** Stand in for the sidebar pane MapSidebar owns, which CommsView teleports into. */
function teleportTarget(): void {
  const searchPane = document.createElement('div')
  searchPane.id = 'msb-pane-search'
  document.body.append(searchPane)
}

function mountView() {
  return mount(CommsView, {
    global: {
      stubs: {
        MapLibreMap: MapLibreMapStub,
        CommsSideMenu: CommsSideMenuStub,
        CommsFilter: CommsFilterStub,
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

// Which radio decodes APRS comes from the `radio` capability (F10) — a fake here.
let fakeRadio: ReturnType<typeof provideFakeRadio>
afterEach(() => {
  fakeRadio.withdraw()
})

describe('CommsView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setMapTiles(true)
    // The APRS layer only runs when an SDR has been chosen as the APRS radio,
    // so the map-control cases start from a configured receiver; the gating
    // itself is exercised in its own cases below.
    fakeRadio = provideFakeRadio({ activeDecoders: { aprs: 1 } })
    // The repeater filters hydrate from the config database on mount; stub the
    // request so no test depends on a backend (asserted in its own case below).
    vi.spyOn(useRepeatersStore(), 'hydrateFiltersFromDb').mockResolvedValue()
    vi.clearAllMocks()
    shared.emit = null
    sideMenuProps = null
    ringsSpies.visible = false
    if (locationState.location) locationState.location.value = null
    localStorage.clear()
    document.body.innerHTML = ''
  })

  describe('teleport target', () => {
    it('teleports the APRS filter pane into the sidebar once it exists', () => {
      teleportTarget()
      mountView()
      // useSidebarPaneTarget('search') resolves synchronously when the pane is
      // already present, so the Teleport is active on first render.
      expect(document.querySelector('#msb-pane-search .comms-filter-stub')).not.toBeNull()
    })

    it('does not teleport until the sidebar panes appear', () => {
      // No teleportTarget(): MapSidebar hasn't rendered its panes, so the
      // Teleport stays gated off and CommsFilter never mounts.
      expect(() => mountView()).not.toThrow()
      expect(document.querySelector('.comms-filter-stub')).toBeNull()
    })
  })

  describe('style selection', () => {
    it('seeds the UK-centred view with the style for the current theme', () => {
      const wrapper = mountView()
      const props = wrapper.findComponent(MapLibreMapStub).props()
      expect(props.styleUrl).toBe(DEFAULT_STYLE)
      expect(props.center).toEqual([-2, 54])
      expect(props.zoom).toBe(6)
    })
  })

  describe('style reconciliation on load', () => {
    it('reloads the style when the theme changed between create and load', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      useThemeStore().setMapTheme('light')
      await nextTick()
      shared.emit!('style-loaded', map)
      expect(map.setStyle).toHaveBeenCalledWith(LIGHT_STYLE, STYLE_OPTIONS)
    })

    it('does not reload when the theme was unchanged before load', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      shared.emit!('style-loaded', map)
      expect(map.setStyle).not.toHaveBeenCalled()
    })

    it('does not reload when no map-created preceded the style load', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('style-loaded', map)
      expect(map.setStyle).not.toHaveBeenCalled()
    })
  })

  describe('world outline', () => {
    it('loads with the map and is told of every style load', () => {
      const map = makeFakeMap()
      mountView()
      expect(worldOutline.load).not.toHaveBeenCalled()
      shared.emit!('map-created', map)
      expect(worldOutline.getMap!()).toBe(map)
      expect(worldOutline.load).toHaveBeenCalledOnce()
      expect(worldOutline.onStyleLoaded).not.toHaveBeenCalled()
      shared.emit!('style-loaded', map)
      shared.emit!('style-loaded', map)
      expect(worldOutline.onStyleLoaded).toHaveBeenCalledTimes(2)
    })

    it('is held off before a theme change replaces the style', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      useThemeStore().setMapTheme('light')
      await nextTick()
      expect(worldOutline.onStyleReplaced).toHaveBeenCalledOnce()
      expect(worldOutline.onStyleReplaced).toHaveBeenCalledBefore(map.setStyle)
    })

    it('waits for the right style when the theme changed before the first load', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      useThemeStore().setMapTheme('light')
      await nextTick()
      shared.emit!('style-loaded', map)
      expect(worldOutline.onStyleLoaded).not.toHaveBeenCalled()
      shared.emit!('style-loaded', map)
      expect(worldOutline.onStyleLoaded).toHaveBeenCalledOnce()
    })

    it('has no map to draw on once the view is gone', () => {
      const wrapper = mountView()
      shared.emit!('map-created', makeFakeMap())
      wrapper.unmount()
      expect(worldOutline.getMap!()).toBeNull()
    })
  })

  describe('offline tier refresh', () => {
    it('refreshes the basemap tiles when a download completes', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      shared.emit!('style-loaded', map)
      const offlineMapsStore = useOfflineMapsStore()
      offlineMapsStore.status = {
        basemap_available: true,
        basemap_max_zoom: 14,
        free_bytes: 0,
        used_bytes: 0,
        sources_configured: true,
        pmtiles_available: true,
        tiers_version: 'v1',
        avg_tile_bytes: { basemap: {} },
      }
      await nextTick() // the first assignment (bootstrap) is skipped

      offlineMapsStore.status = { ...offlineMapsStore.status, tiers_version: 'v2' }
      await nextTick()

      expect(map.getSource).toHaveBeenCalledWith('openmaptiles')
    })
  })

  describe('theme changes', () => {
    it('switches the style when the theme changes after load', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      useThemeStore().setMapTheme('light')
      await nextTick()
      expect(map.setStyle).toHaveBeenCalledExactlyOnceWith(LIGHT_STYLE, STYLE_OPTIONS)
    })

    it('does nothing when the map is not yet created', async () => {
      mountView()
      useThemeStore().setMapTheme('light')
      await expect(nextTick()).resolves.not.toThrow()
    })
  })

  describe('map controls', () => {
    it('initialises the range-rings and APRS controls and hides the native corner', () => {
      const map = makeFakeMap()
      const native = document.createElement('div')
      native.className = 'maplibregl-ctrl-top-right'
      map._container.appendChild(native)
      mountView()
      shared.emit!('map-created', map)
      expect(ringsSpies.onAdd).toHaveBeenCalledWith(map)
      expect(aprsSpies.onAdd).toHaveBeenCalledWith(map)
      expect(repeatersSpies.onAdd).toHaveBeenCalledWith(map)
      expect(native.style.display).toBe('none') // native controls hidden
      expect(locationState.start).toHaveBeenCalledOnce()
      expect(markerSpies.addTo).toHaveBeenCalledWith(map)
      expect(ctxMenuSpies.attach).toHaveBeenCalledWith(map) // right-click set-location enabled
    })

    it('detaches the right-click location menu on unmount', () => {
      const map = makeFakeMap()
      const wrapper = mountView()
      shared.emit!('map-created', map)
      wrapper.unmount()
      expect(ctxMenuSpies.detach).toHaveBeenCalledWith(map)
    })

    it('seeds the range-rings active state from the control', async () => {
      ringsSpies.visible = true
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      await nextTick()
      expect(sideMenuProps!.rangeRingsActive).toBe(true)
    })

    it('follows a place-names change made on another map or in Settings', async () => {
      const basemapStore = useBasemapStore()
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      await nextTick()

      basemapStore.setLayer('names', !basemapStore.layers.names)
      await nextTick()

      // Names are shared across domains, so this map follows the store rather
      // than only its own rail button.
      expect(namesSpies.setVisible).toHaveBeenCalledWith(basemapStore.layers.names)
    })

    it('follows a roads change made on another map or in Settings', async () => {
      const basemapStore = useBasemapStore()
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      await nextTick()

      basemapStore.setLayer('roads', !basemapStore.layers.roads)
      await nextTick()
      expect(roadsSpies.setVisible).toHaveBeenCalledWith(basemapStore.layers.roads)
    })

    it('shows only the layer comms.defaultLayers names, off by default', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      // The shipped default is ["repeaters"], and exactly one layer is ever
      // drawn — so APRS is explicitly switched off.
      expect(repeatersSpies.setVisible).toHaveBeenCalledWith(true)
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(false)
    })

    it('shows the APRS layer when the config names it, with a receiver present', () => {
      const comms = useCommsStore()
      vi.spyOn(comms, 'hydrateDefaultLayers').mockResolvedValue()
      comms.defaultLayers = ['aprs']
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(true)
      expect(repeatersSpies.setVisible).toHaveBeenCalledWith(false)
    })

    it('loads the default-layers config and the repeater filters on mount', () => {
      const comms = useCommsStore()
      const layersSpy = vi.spyOn(comms, 'hydrateDefaultLayers').mockResolvedValue()
      const filtersSpy = vi.spyOn(useRepeatersStore(), 'hydrateFiltersFromDb').mockResolvedValue()
      mountView()
      expect(layersSpy).toHaveBeenCalledOnce()
      expect(filtersSpy).toHaveBeenCalledOnce()
    })

    it('re-reads the Comms layers after a config upload and selects the uploaded layer', async () => {
      const comms = useCommsStore()
      const layersSpy = vi.spyOn(comms, 'hydrateDefaultLayers').mockImplementation(async () => {
        comms.defaultLayers = ['aprs']
      })
      const filtersSpy = vi.spyOn(useRepeatersStore(), 'hydrateFiltersFromDb').mockResolvedValue()
      const selectSpy = vi.spyOn(comms, 'selectLayer')
      mountView()
      await flushPromises()
      layersSpy.mockClear()
      filtersSpy.mockClear()
      selectSpy.mockClear()

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(layersSpy).toHaveBeenCalledOnce()
      expect(filtersSpy).toHaveBeenCalledOnce()
      expect(selectSpy).toHaveBeenCalledExactlyOnceWith('aprs')
    })

    it('selects no layer after a config upload that names none', async () => {
      const comms = useCommsStore()
      vi.spyOn(comms, 'hydrateDefaultLayers').mockImplementation(async () => {
        comms.defaultLayers = []
      })
      const selectSpy = vi.spyOn(comms, 'selectLayer')
      mountView()
      await flushPromises()

      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()

      expect(selectSpy).not.toHaveBeenCalled()
    })

    it('applies a later defaultLayers change to the APRS layer', async () => {
      const comms = useCommsStore()
      vi.spyOn(comms, 'hydrateDefaultLayers').mockResolvedValue()
      comms.defaultLayers = ['aprs']
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      aprsSpies.setVisible.mockClear()
      comms.defaultLayers = [] // config now names no layer at all
      await nextTick()
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(false)
    })

    it('applies a later defaultLayers change to the repeater layer', async () => {
      const comms = useCommsStore()
      vi.spyOn(comms, 'hydrateDefaultLayers').mockResolvedValue()
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      repeatersSpies.setVisible.mockClear()
      comms.defaultLayers = ['aprs'] // the config swaps repeaters for APRS
      await nextTick()
      expect(repeatersSpies.setVisible).toHaveBeenCalledWith(false)
    })

    it('zoom buttons drive the map', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      ;(sideMenuProps!.zoomIn as () => void)()
      ;(sideMenuProps!.zoomOut as () => void)()
      expect(map.zoomIn).toHaveBeenCalledOnce()
      expect(map.zoomOut).toHaveBeenCalledOnce()
    })

    it('go-to-location flies to the user location, zooming in to at least the locate zoom', () => {
      locationState.location!.value = { lat: 55, lon: -1.5, accuracy: 10 }
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      ;(sideMenuProps!.goToLocation as () => void)()
      expect(map.flyTo).toHaveBeenCalledWith({ center: [-1.5, 55], zoom: 10 })
    })

    it('go-to-location does nothing without a fix', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      ;(sideMenuProps!.goToLocation as () => void)()
      expect(map.flyTo).not.toHaveBeenCalled()
    })

    it('toggling range rings drives the control and flips its active state', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      expect(sideMenuProps!.rangeRingsActive).toBe(false)
      ;(sideMenuProps!.toggleRangeRings as () => void)()
      await nextTick()
      expect(ringsSpies.handleClickPublic).toHaveBeenCalledOnce()
      expect(sideMenuProps!.rangeRingsActive).toBe(true)
    })

    it('adds the coordinate grid with its own layer ids, off by default', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      // The mesh is the map's subject while it shows, so the grid's dimming passes under it.
      expect(gridSpies.construct).toHaveBeenCalledWith('comms-grid', MESH_LAYER_IDS)
      expect(gridSpies.setGridSystem).toHaveBeenLastCalledWith(null)
      expect(gridSpies.onAdd).toHaveBeenCalledWith(map)
      expect(sideMenuProps!.selectedGrid).toBeNull()
    })

    it('starts with the grid on when the former Maidenhead switch was on', () => {
      localStorage.setItem('sentinel_comms_maidenheadGrid', '1')
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      expect(gridSpies.setGridSystem).toHaveBeenLastCalledWith(maidenheadGridSystem)
      expect(sideMenuProps!.selectedGrid).toBe('maidenhead')
    })

    it('draws the grid picked in the rail, and clears it when picked again', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      const selectGrid = sideMenuProps!.selectGrid as (id: string) => void
      selectGrid('maidenhead')
      await nextTick()
      expect(gridSpies.setGridSystem).toHaveBeenLastCalledWith(maidenheadGridSystem)
      expect(sideMenuProps!.selectedGrid).toBe('maidenhead')
      selectGrid('maidenhead')
      await nextTick()
      expect(gridSpies.setGridSystem).toHaveBeenLastCalledWith(null)
      expect(sideMenuProps!.selectedGrid).toBeNull()
    })

    it('a grid picked before the map exists is drawn once it does', async () => {
      mountView()
      ;(sideMenuProps!.selectGrid as (id: string) => void)('maidenhead')
      await nextTick()
      expect(gridSpies.setGridSystem).not.toHaveBeenCalled()
      shared.emit!('map-created', makeFakeMap())
      expect(gridSpies.setGridSystem).toHaveBeenLastCalledWith(maidenheadGridSystem)
    })

    it("passes the operator's position to the rail", async () => {
      mountView()
      expect(sideMenuProps!.userPosition).toBeNull()
      locationState.location!.value = { lat: 51.52, lon: -0.72, accuracy: 10 }
      await nextTick()
      expect(sideMenuProps!.userPosition).toEqual([-0.72, 51.52])
    })

    it('gives the grid a position that was known before the map existed', () => {
      mountView()
      locationState.location!.value = { lat: 51.52, lon: -0.72, accuracy: 10 }
      gridSpies.setUserPosition.mockClear()
      shared.emit!('map-created', makeFakeMap())
      expect(gridSpies.setUserPosition).toHaveBeenCalledExactlyOnceWith([-0.72, 51.52])
    })

    it("moves the grid's own-square outline with the location fix, and clears it", async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      locationState.location!.value = { lat: 55, lon: -1.5, accuracy: 10 }
      await nextTick()
      expect(gridSpies.setUserPosition).toHaveBeenLastCalledWith([-1.5, 55])
      locationState.location!.value = null
      await nextTick()
      expect(gridSpies.setUserPosition).toHaveBeenLastCalledWith(null)
    })

    it('keeps the store told where APRS is received', async () => {
      locationState.location!.value = { lon: -0.1, lat: 51.5, accuracy: 0 }
      mountView()
      expect(useCommsStore().aprsReceiverPosition).toEqual([-0.1, 51.5])
      locationState.location!.value = null
      await flushPromises()
      expect(useCommsStore().aprsReceiverPosition).toBeNull()
    })

    it('draws APRS routes from map creation to unmount, rebuilt on every style load', () => {
      for (const spy of Object.values(routeLayerSpies)) spy.mockClear()
      const map = makeFakeMap()
      const wrapper = mountView()
      shared.emit!('map-created', map)
      expect(routeLayerSpies.onAdd).toHaveBeenCalledExactlyOnceWith(map)
      expect(routeLayerSpies.initLayers).not.toHaveBeenCalled()
      shared.emit!('style-loaded', map)
      shared.emit!('style-loaded', map)
      expect(routeLayerSpies.initLayers).toHaveBeenCalledTimes(2)
      wrapper.unmount()
      expect(routeLayerSpies.onRemove).toHaveBeenCalledOnce()
    })

    it('rebuilds the grid layers whenever a style loads', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      shared.emit!('style-loaded', map)
      expect(gridSpies.initLayers).toHaveBeenCalledOnce()
    })

    // The rail no longer carries the data-layer buttons: the sidebar's FILTER
    // sub-tabs and Settings › COMMS › Map Layers flip the store flags directly,
    // and the view drives each control off its flag. These replace the old
    // "toggling APRS from the rail" cases.
    it('follows an APRS layer switch made on the store', async () => {
      const comms = useCommsStore()
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      aprsSpies.setVisible.mockClear()

      comms.selectLayer('aprs')
      await nextTick()
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(true)

      aprsSpies.setVisible.mockClear()
      comms.setAprsLayerVisible(false)
      await nextTick()
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(false)
    })

    it('lights the APRS layer when its flag goes on, even with no receiver', async () => {
      const comms = useCommsStore()
      // With no designated receiver, the notice explains the empty map, so the
      // layer is not held off.
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      aprsSpies.setVisible.mockClear()

      comms.setAprsLayerVisible(true)
      await nextTick()
      expect(aprsSpies.setVisible).toHaveBeenCalledWith(true)
    })

    it('follows a repeaters layer switch made on the store', async () => {
      const comms = useCommsStore()
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      // Let the watcher settle on the config-driven "on" before switching it
      // off, so the assertion below reads the switch and not the initial state.
      await nextTick()
      repeatersSpies.setVisible.mockClear()

      comms.setRepeatersLayerVisible(false)
      await nextTick()
      expect(repeatersSpies.setVisible).toHaveBeenCalledWith(false)

      repeatersSpies.setVisible.mockClear()
      comms.selectLayer('repeaters')
      await nextTick()
      expect(repeatersSpies.setVisible).toHaveBeenCalledWith(true)
    })

    it('initialises the shared location-names and roads controls on the map', () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      expect(namesSpies.onAdd).toHaveBeenCalledWith(map)
      expect(roadsSpies.onAdd).toHaveBeenCalledWith(map)
    })

    // LOCATION NAMES left the rail for Settings, so the view no longer passes a
    // toggle down — it only follows the shared basemap store (covered by
    // "follows a place-names change made on another map or in Settings" above).
    // What still needs proving is that a store change arriving before the map
    // exists is harmless, since the control is null until map-created.
    it('does nothing when a base-map layer changes before the map exists', async () => {
      const basemapStore = useBasemapStore()
      mountView()
      basemapStore.setLayer('names', !basemapStore.layers.names)
      basemapStore.setLayer('roads', !basemapStore.layers.roads)
      await nextTick()
      expect(namesSpies.setVisible).not.toHaveBeenCalled()
      expect(roadsSpies.setVisible).not.toHaveBeenCalled()
    })

    it('does nothing when a data layer changes before the map exists', async () => {
      const comms = useCommsStore()
      mountView()
      comms.selectLayer('aprs')
      await nextTick()
      expect(aprsSpies.setVisible).not.toHaveBeenCalled()
    })

    it('re-asserts the base-map layer visibility on every style load', () => {
      const map = makeFakeMap()
      mountView()
      expect(basemapLayerSync.groups).toEqual(['borders'])
      expect(basemapLayerSync.getMap!()).toBeNull()
      shared.emit!('map-created', map)
      expect(basemapLayerSync.getMap!()).toBe(map)
      namesSpies.applyVisibility.mockClear()
      roadsSpies.applyVisibility.mockClear()
      basemapLayerSync.apply.mockClear()
      ringsSpies.initRings.mockClear()
      // A fresh style ships its own layer visibilities (and drops the range
      // rings' sources/layers), so all four must reapply.
      shared.emit!('style-loaded', map)
      expect(namesSpies.applyVisibility).toHaveBeenCalledOnce()
      expect(roadsSpies.applyVisibility).toHaveBeenCalledOnce()
      expect(basemapLayerSync.apply).toHaveBeenCalledOnce()
      expect(ringsSpies.initRings).toHaveBeenCalledOnce()
      shared.emit!('style-loaded', map)
      expect(namesSpies.applyVisibility).toHaveBeenCalledTimes(2)
      expect(roadsSpies.applyVisibility).toHaveBeenCalledTimes(2)
      expect(basemapLayerSync.apply).toHaveBeenCalledTimes(2)
      expect(ringsSpies.initRings).toHaveBeenCalledTimes(2)
    })

    it('updates the marker + range-rings centre when a location fix arrives', async () => {
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map) // controls now exist
      // A GPS fix arrives after the map + controls are ready (real-world order).
      locationState.location!.value = { lat: 55, lon: -1.5, accuracy: 10 }
      await nextTick()
      expect(markerSpies.update).toHaveBeenCalledWith(-1.5, 55)
      // The rings follow the ring origin, which defaults to the operator.
      expect(ringsSpies.setOrigin).toHaveBeenCalledWith(
        expect.objectContaining({ longitude: -1.5, latitude: 55, kind: 'user' }),
      )
    })

    it('removes the marker when the location is cleared', async () => {
      locationState.location!.value = { lat: 55, lon: -1.5, accuracy: 10 }
      const map = makeFakeMap()
      mountView()
      shared.emit!('map-created', map)
      markerSpies.remove.mockClear()
      locationState.location!.value = null
      await nextTick()
      expect(markerSpies.remove).toHaveBeenCalled()
      expect(ringsSpies.setOrigin).toHaveBeenCalledWith(null)
    })

    it('tears down the controls and marker on unmount', () => {
      const map = makeFakeMap()
      const wrapper = mountView()
      shared.emit!('map-created', map)
      wrapper.unmount()
      expect(ringsSpies.onRemove).toHaveBeenCalledOnce()
      expect(gridSpies.onRemove).toHaveBeenCalledOnce()
      expect(aprsSpies.onRemove).toHaveBeenCalledOnce()
      expect(repeatersSpies.onRemove).toHaveBeenCalledOnce()
      expect(namesSpies.onRemove).toHaveBeenCalledOnce()
      expect(roadsSpies.onRemove).toHaveBeenCalledOnce()
      expect(markerSpies.remove).toHaveBeenCalled()
    })

    it('unmounts cleanly when no map was ever created', () => {
      const wrapper = mountView()
      expect(() => wrapper.unmount()).not.toThrow()
      expect(useCommsStore().mapCenter).toBeNull()
    })

    it('reopens where the operator left the map', () => {
      const map = makeFakeMap()
      map.getZoom.mockReturnValue(9)
      const wrapper = mountView()
      shared.emit!('map-created', map)
      wrapper.unmount()

      const props = mountView().findComponent(MapLibreMapStub).props()

      expect(props.center).toEqual([1, 51])
      expect(props.zoom).toBe(9)
    })
  })

  it('has no accessibility violations', async () => {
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
    expect(heading.text()).toBe('Comms domain')
  })
})

// The APRS layer only has data behind it when a radio is named as the APRS
// receiver in Settings → COMMS. Without one the layer is forced off whatever the
// config or the Settings switch says, rather than drawing a permanently empty
// layer. (The rail no longer carries an APRS button, so there is no prop to
// report the missing receiver with — the gate is the forced-off layer itself.)
describe('CommsView — APRS with no receiver', () => {
  /**
   * APRS needs the radio designated under Settings › COMMS › APRS SDR
   * (`comms.aprsSdrRadioId`) or a KISS TNC. Without either the layer is still
   * offered, and CommsSourceNotice covers the map with the no-data card while
   * APRS is chosen, leaving the rails up so REPEATERS is a click away.
   */
  beforeEach(() => {
    setActivePinia(createPinia())
    setMapTiles(true)
    fakeRadio = provideFakeRadio({ activeDecoders: { aprs: null } })
    vi.spyOn(useRepeatersStore(), 'hydrateFiltersFromDb').mockResolvedValue()
    // The config names APRS, so the layer should show whatever the receiver.
    const comms = useCommsStore()
    vi.spyOn(comms, 'hydrateDefaultLayers').mockResolvedValue()
    comms.defaultLayers = ['aprs']
    vi.clearAllMocks()
    shared.emit = null
    sideMenuProps = null
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('shows the layer with no receiver, as the config asks', () => {
    const map = makeFakeMap()
    mountView()
    shared.emit!('map-created', map)

    expect(aprsSpies.setVisible).toHaveBeenCalledWith(true)
    expect(aprsSpies.setVisible).not.toHaveBeenCalledWith(false)
  })

  it('leaves the layer alone when a receiver is designated or cleared', async () => {
    const map = makeFakeMap()
    mountView()
    shared.emit!('map-created', map)
    // Let the config-driven watchers settle, so only the receiver changes count.
    await nextTick()
    aprsSpies.setVisible.mockClear()

    useSettingsStore().setSetting('comms', 'aprsSdrRadioId', 3)
    await nextTick()
    useSettingsStore().setSetting('comms', 'aprsSdrRadioId', null)
    await nextTick()

    expect(aprsSpies.setVisible).not.toHaveBeenCalled()
  })

  it('shows the no-data card, rails kept, while APRS is on show', async () => {
    const wrapper = mountView()
    useCommsStore().selectLayer('aprs')
    await nextTick()

    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No SDR configured.')
    expect(document.body.dataset.noData).toBeUndefined()
  })

  it('shows no card for REPEATERS, which needs no radio or internet', async () => {
    const wrapper = mountView()
    useCommsStore().selectLayer('repeaters')
    await nextTick()

    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('leaves the radio platform alone: the backend owns decode', () => {
    mountView()
    expect(fakeRadio.decoders.refresh).not.toHaveBeenCalled()
    expect(fakeRadio.decoders.start).not.toHaveBeenCalled()
  })
})

describe('CommsView — MESH', () => {
  /**
   * MESH is the MeshCore live map (ADR 0012). While it is the layer on show the
   * view reads its sources' status from `/api/comms/mesh/status`, for the
   * no-source card and the live log; it stops reading when another layer is chosen.
   */
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setActivePinia(createPinia())
    setMapTiles(true)
    fakeRadio = provideFakeRadio({ activeDecoders: { aprs: 1 } })
    vi.spyOn(useRepeatersStore(), 'hydrateFiltersFromDb').mockResolvedValue()
    vi.spyOn(useCommsStore(), 'hydrateDefaultLayers').mockResolvedValue()
    fetchMock = vi.fn(async () =>
      Response.json({ configured: false, configError: null, sources: [] }),
    )
    vi.stubGlobal('fetch', fetchMock)
    shared.emit = null
    sideMenuProps = null
    localStorage.clear()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const meshStatusCalls = () =>
    fetchMock.mock.calls.filter(([url]) => String(url) === '/api/comms/mesh/status')

  it('shows MESH when the config names it, and nothing of APRS or REPEATERS', () => {
    useCommsStore().defaultLayers = ['mesh']
    mountView()
    shared.emit!('map-created', makeFakeMap())
    expect(useCommsStore().activeLayer).toBe('mesh')
    expect(aprsSpies.setVisible).toHaveBeenCalledWith(false)
    expect(repeatersSpies.setVisible).toHaveBeenCalledWith(false)
  })

  it('follows a later defaultLayers change onto and off MESH', async () => {
    const comms = useCommsStore()
    mountView()
    shared.emit!('map-created', makeFakeMap())
    comms.defaultLayers = ['mesh']
    await nextTick()
    expect(comms.meshLayerVisible).toBe(true)
    comms.defaultLayers = ['repeaters']
    await nextTick()
    expect(comms.meshLayerVisible).toBe(false)
  })

  it('reads the MeshCore status only while MESH is on show, and shows the no-source card', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(meshStatusCalls()).toHaveLength(0)

    useCommsStore().selectLayer('mesh')
    await flushPromises()
    expect(meshStatusCalls()).toHaveLength(1)
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No MeshCore source configured.')

    useCommsStore().selectLayer('repeaters')
    await flushPromises()
    expect(wrapper.find('.no-url-overlay').exists()).toBe(false)
  })

  it('shows kept traffic, or only live, as the setting says', async () => {
    useCommsStore().setMeshTraffic('live')
    mountView()
    expect(useMeshStore().retainedShown).toBe(false)
    useCommsStore().setMeshTraffic('retained')
    await nextTick()
    expect(useMeshStore().retainedShown).toBe(true)
  })

  describe('live feed', () => {
    const closeStream = vi.fn()

    /** Show MESH with a source set, or not, as the status API says. */
    async function mountMesh(configured: boolean) {
      fetchMock.mockImplementation(async () =>
        Response.json({ configured, configError: null, sources: [] }),
      )
      useCommsStore().defaultLayers = ['mesh']
      const wrapper = mountView()
      shared.emit!('map-created', makeFakeMap())
      await flushPromises()
      return wrapper
    }
    beforeEach(() => {
      closeStream.mockClear()
      openMeshLiveStream.mockReset().mockReturnValue({ close: closeStream })
    })

    it('listens while MESH has a source, and stops when another layer is chosen', async () => {
      await mountMesh(true)
      expect(openMeshLiveStream).toHaveBeenCalledExactlyOnceWith(
        '/api/comms/mesh',
        expect.anything(),
      )
      useCommsStore().selectLayer('repeaters')
      await flushPromises()
      expect(closeStream).toHaveBeenCalledOnce()
    })

    it('does not listen with no source', async () => {
      await mountMesh(false)
      expect(openMeshLiveStream).not.toHaveBeenCalled()
    })
  })

  describe('map layers', () => {
    interface MeshLayerOptions {
      visible: { value: boolean }
      ground: { value: string }
      labelFields: { value: unknown }
    }
    const optionsGiven = () => meshLayerSpies.use.mock.lastCall![0] as MeshLayerOptions

    it('show while MESH is the layer chosen, in the theme’s ground', async () => {
      useThemeStore().setMapTheme('light')
      mountView()
      expect(optionsGiven().visible.value).toBe(false)
      expect(optionsGiven().ground.value).toBe('bright')
      useCommsStore().selectLayer('mesh')
      useThemeStore().setMapTheme('night')
      expect(optionsGiven().visible.value).toBe(true)
      expect(optionsGiven().ground.value).toBe('night')
    })

    it('are drawn after the grid on each style load, so the grid lifts them', () => {
      mountView()
      const map = makeFakeMap()
      shared.emit!('map-created', map)
      gridSpies.initLayers.mockClear()
      meshLayerSpies.onStyleLoaded.mockClear()
      shared.emit!('style-loaded', map)
      expect(meshLayerSpies.onStyleLoaded).toHaveBeenCalledExactlyOnceWith(map)
      expect(gridSpies.initLayers.mock.invocationCallOrder[0]!).toBeLessThan(
        meshLayerSpies.onStyleLoaded.mock.invocationCallOrder[0]!,
      )
    })

    it('frame routes clear of what covers the map', () => {
      mountView()
      expect(optionsGiven()).toMatchObject({ coveredEdges: commsMapCoveredEdges })
    })

    it('label nodes in the app’s own font, and with the fields chosen in Settings', () => {
      mountView()
      expect(optionsGiven()).toMatchObject({
        labelFonts: { latin: 'Barlow Condensed Medium', other: 'Noto Sans Regular' },
      })
      const fields = { ...DEFAULT_MESH_LABEL_FIELDS, role: true }
      useCommsStore().setMeshLabelFields(fields)
      expect(optionsGiven().labelFields.value).toEqual(fields)
    })

    it('move focus to the map on a phone when the log shows something there', () => {
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
      mountView()
      const focus = vi.fn()
      shared.emit!('map-created', { ...makeFakeMap(), getCanvas: () => ({ focus }) })
      useMeshStore().requestOnMap({ kind: 'locate', position: [1, 2] })
      expect(focus).toHaveBeenCalledOnce()
    })

    it('let go of the map when the view goes', () => {
      const wrapper = mountView()
      meshLayerSpies.detach.mockClear()
      wrapper.unmount()
      expect(meshLayerSpies.detach).toHaveBeenCalledOnce()
    })
  })

  it('names MESH in the map region description', () => {
    const wrapper = mountView()
    expect(wrapper.html()).toContain('MeshCore mesh traffic')
  })
})

describe('CommsView — map tiles', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
  })

  it('mounts nothing of the section, only a plain cover, until the tile status answers', () => {
    setMapTiles(null)
    const wrapper = mountView()
    expect(wrapper.find('.section-checking-cover').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'CommsSideMenu' }).exists()).toBe(false)
  })

  it('shows only the map-tiles card, with no map behind it, when there are no tiles', () => {
    setMapTiles(false)
    const wrapper = mountView()
    expect(wrapper.find('.no-url-overlay-title-main').text()).toBe('No map tiles downloaded.')
    expect(wrapper.findComponent({ name: 'CommsSideMenu' }).exists()).toBe(false)
  })
})
