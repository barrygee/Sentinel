<template>
  <div id="map-wrap" data-domain="land">
    <h1 class="sr-only">Land domain</h1>
    <NoUrlOverlay domain="land" />
    <MapLibreMap
      ref="mapRef"
      :style-url="styleUrl"
      region-label="Land domain map"
      region-description="Interactive map of APRS stations and UK amateur-radio repeaters, with an optional Maidenhead grid locator overlay. The same items are listed in accessible data tables."
      :center="[-2, 54]"
      :zoom="6"
      @map-created="onMapCreated"
      @style-loaded="onStyleLoaded"
    />
    <LandSideMenu
      :zoom-in="zoomIn"
      :zoom-out="zoomOut"
      :go-to-location="goToLocation"
      :toggle-range-rings="toggleRangeRings"
      :range-rings-active="rangeRingsActive"
      :toggle-grid-locator="toggleGridLocator"
      :grid-locator-active="gridLocatorActive"
      :user-locator="userLocator"
      :location-active="locationActive"
    />
    <!-- msb-pane-search lives in MapSidebar, a sibling of <RouterView> in
         App.vue — see useSidebarPaneTarget for why this waits rather than
         teleporting unconditionally. -->
    <Teleport v-if="searchPaneReady" :to="sidebarPaneSelector('search')">
      <LandFilter />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import type { Map } from 'maplibre-gl'
import { basemapStyleUrl, setMapStyle } from '@sentinel/map-kit/utils/mapStyle'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { useLandStore, isLandLayer } from './stores/land'
import { useRepeatersStore } from './stores/repeaters'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import { useConnectivity } from '@sentinel/shell-api/composables/useConnectivity'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useRangeRingOrigin } from '@sentinel/map-kit/composables/useRangeRingOrigin'
import { useMapContextMenu } from '@sentinel/map-kit/composables/useMapContextMenu'
import { useOfflineTierRefresh } from '@sentinel/map-kit/composables/useOfflineTierRefresh'
import { useBasemapLayerSync } from '@sentinel/map-kit/composables/useBasemapLayerSync'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import MapLibreMap from '@sentinel/map-kit/MapLibreMap.vue'
import NoUrlOverlay from '@sentinel/shell-api/overlays/NoUrlOverlay.vue'
import LandSideMenu from './LandSideMenu.vue'
import LandFilter from './LandFilter.vue'
import { sidebarPaneSelector } from '@sentinel/shell-api/constants/sidebarPanes'
import { useSidebarPaneTarget } from '@sentinel/shell-api/composables/useSidebarPaneTarget'
import { UserLocationMarker } from '@sentinel/map-kit/UserLocationMarker'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useRadio } from '@sentinel/shell-api/shell/useRadio'
import { AprsStationsControl } from './controls/aprs/AprsStationsControl'
import { RepeatersControl } from './controls/repeaters/RepeatersControl'
import { MaidenheadGridControl } from '@sentinel/map-kit/controls/maidenhead-grid/MaidenheadGridControl'
import { locatorForPosition } from '@sentinel/map-kit/utils/maidenhead'
import { LandRangeRingsControl } from '@sentinel/map-kit/controls/range-rings/LandRangeRingsControl'
import { NamesToggleControl } from '@sentinel/map-kit/controls/names/NamesToggleControl'
import { SdrManagerSitesControl } from '@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl'
import { RoadsToggleControl } from '@sentinel/map-kit/controls/roads/RoadsToggleControl'
import { TerrainToggleControl } from '@sentinel/map-kit/controls/terrain/TerrainToggleControl'

/** Zoom level the map flies to when centring on the user's location. */
const LOCATE_ZOOM = 10

const appStore = useAppStore()
const themeStore = useThemeStore()
const offlineMapsStore = useOfflineMapsStore()
const landStore = useLandStore()
const repeatersStore = useRepeatersStore()
const basemapStore = useBasemapStore()
const sdrManagerSitesStore = useSdrManagerSitesStore()
const settingsStore = useSettingsStore()
// Whether anything decodes APRS comes from the radio platform (F10).
const { radio } = useRadio()
const mapRef = ref<InstanceType<typeof MapLibreMap> | null>(null)
const { ready: searchPaneReady } = useSidebarPaneTarget('search')

// User location drives the "go to my location" button and the on-map location
// marker (shared app-wide via useUserLocation).
const { location: userLocation, start: startLocation } = useUserLocation()
const getUserLocation = (): [number, number] | null =>
  userLocation.value ? [userLocation.value.lon, userLocation.value.lat] : null
const _locationMarker = new UserLocationMarker('user-location-marker')

// Where the range rings are centred — your own position by default, but equally
// an SDR host site or a chosen point (see useRangeRingOrigin). Shared app-wide, so
// the Air map and the Settings panel agree with this one.
const { origin: ringOrigin } = useRangeRingOrigin()

// Right-click "SET LOCATION" menu (matches the Air/Space maps). Setting a
// location dispatches sentinel:setUserLocation, which useUserLocation handles
// app-wide; the marker then follows via the userLocation watcher.
const ctxMenu = useMapContextMenu()

let _map: Map | null = null
let _initialStyleUrl: string | null = null
let _aprsControl: AprsStationsControl | null = null
let _repeatersControl: RepeatersControl | null = null
let _rangeRingsControl: LandRangeRingsControl | null = null
let _gridLocatorControl: MaidenheadGridControl | null = null
let _namesControl: NamesToggleControl | null = null
// SDR host sites are plotted on every domain map, this one included — see
// SdrManagerSitesControl. No side-menu button: the sites are always shown.
let _sdrManagerSitesControl: SdrManagerSitesControl | null = null
let _roadsControl: RoadsToggleControl | null = null
let _terrainControl: TerrainToggleControl | null = null

// Borders have no rail button: Settings › Map is their only switch, and
// this map follows it through the shared basemap store.
const basemapLayerSync = useBasemapLayerSync(() => _map, ['borders'])

// Reload the offline basemap/terrain tiles when a download job completes
// while this map is showing the offline style — see the composable's doc.
const offlineTierRefresh = useOfflineTierRefresh(
  () => _map,
  () => !appStore.isOnline,
  () => _terrainControl,
)

// APRS has a receiver only once an SDR has been named as the APRS radio in
// Settings → LAND (backed by the same single backend decode bridge the SDR
// panel's APRS button drives). Without one nothing is decoding, so the layer is
// forced off whatever the Settings switch says, rather than offering a layer
// that could only ever be empty.
const aprsSourceConfigured = computed(
  () => (radio.value?.decoders.activeRadioId('aprs') ?? null) !== null,
)
// Reactive toggle state backing the rail's range-rings button.
const rangeRingsActive = ref(false)
// Reactive toggle state backing the rail's grid locator button.
const gridLocatorActive = ref(false)
// The operator's six-character locator (the precision hams usually quote),
// shown in the grid button's tooltip and accessible name.
const userLocator = computed(() =>
  userLocation.value ? locatorForPosition(userLocation.value.lon, userLocation.value.lat) : null,
)
const locationActive = computed(() => userLocation.value !== null)

const styleUrl = computed(() => basemapStyleUrl(appStore.isOnline, themeStore.mapTheme))

// Connectivity and theme both swap the basemap; `onStyleLoaded` re-asserts the
// layer toggles once the new style has loaded.
function syncStyleToState(): void {
  if (_map) setMapStyle(_map, styleUrl.value)
}

useConnectivity(syncStyleToState)
watch(() => themeStore.mapTheme, syncStyleToState)

function onMapCreated(m: Map) {
  _map = m
  _initialStyleUrl = styleUrl.value

  // The map features are IControls that own their layers/markers. We init them
  // directly (onAdd) rather than adding their default buttons — the side menu
  // owns the visible controls — and hide the native control corner.
  _rangeRingsControl = new LandRangeRingsControl(ringOrigin.value)
  _gridLocatorControl = new MaidenheadGridControl('land-maidenhead', 'sentinel_land_maidenheadGrid')
  _aprsControl = new AprsStationsControl(landStore)
  _repeatersControl = new RepeatersControl(landStore, repeatersStore)
  // Location names and roads are shared base-map layers driven by the
  // cross-domain basemap store, so Land shows whatever the other domains were
  // last set to. Roads has no button of its own — the control exists purely to
  // apply the stored visibility to this map's style.
  _namesControl = new NamesToggleControl(basemapStore)
  _roadsControl = new RoadsToggleControl(basemapStore)
  _terrainControl = new TerrainToggleControl(basemapStore, offlineMapsStore)
  _sdrManagerSitesControl = new SdrManagerSitesControl(sdrManagerSitesStore, settingsStore, {
    // The operator's own position joins the grouping pass, so an SDR host sitting
    // on top of it collapses into a count instead of two marks smearing
    // together; the marker is handed over so the count can stand in for it.
    getUserLocation,
    userMarker: _locationMarker,
  })
  _sdrManagerSitesControl.onAdd(m)
  _rangeRingsControl.onAdd(m)
  _gridLocatorControl.onAdd(m)
  _aprsControl.onAdd(m)
  _repeatersControl.onAdd(m)
  _namesControl.onAdd(m)
  _roadsControl.onAdd(m)
  _terrainControl.onAdd(m)
  // APRS starts visible per the land.defaultLayers config (default ["aprs"]),
  // but only once a radio is decoding it.
  _aprsControl.setVisible(aprsSourceConfigured.value && landStore.defaultLayers.includes('aprs'))
  // Repeaters follow the same config, with no receiver gate.
  _repeatersControl.setVisible(landStore.defaultLayers.includes('repeaters'))
  rangeRingsActive.value = _rangeRingsControl.visible
  gridLocatorActive.value = _gridLocatorControl.visible

  const nativeCtrl = m.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-top-right')
  if (nativeCtrl) nativeCtrl.style.display = 'none'

  // Begin resolving the user's location, show its marker, and enable the
  // right-click "set my location" menu.
  startLocation()
  _locationMarker.addTo(m)
  ctxMenu.attach(m)
}

// ── side-menu handlers ─────────────────────────────────────────────────────
function zoomIn() {
  _map?.zoomIn()
}
function zoomOut() {
  _map?.zoomOut()
}
function goToLocation() {
  const location = getUserLocation()
  if (!_map || !location) return
  _map.flyTo({ center: location, zoom: Math.max(_map.getZoom(), LOCATE_ZOOM) })
}
function toggleRangeRings() {
  _rangeRingsControl?.handleClickPublic()
  rangeRingsActive.value = !rangeRingsActive.value
}
function toggleGridLocator() {
  _gridLocatorControl?.handleClickPublic()
  gridLocatorActive.value = !gridLocatorActive.value
}

/** Re-read the Land layer settings after an app-config JSON upload, so the
 *  map (and the sidebar's layer tabs) show what the uploaded file says. */
async function hydrateLayersFromDb(): Promise<void> {
  await Promise.all([landStore.hydrateDefaultLayers(), repeatersStore.hydrateFiltersFromDb()])
  const [layer] = landStore.defaultLayers
  if (isLandLayer(layer)) landStore.selectLayer(layer)
}
useDocumentEvent('sentinel:config-uploaded', () => void hydrateLayersFromDb())

onMounted(() => {
  // The backend resumes the persisted APRS radio on startup, so the database is
  // the truth about whether anything is decoding — the store's localStorage
  // cache can be stale on a browser that never opened the SDR panel.
  void radio.value?.decoders.refresh('aprs')

  // Load the default-layers config, then apply it to the APRS layer (and keep it
  // in sync if the config changes, or if the APRS radio is chosen/cleared).
  void landStore.hydrateDefaultLayers()
  void repeatersStore.hydrateFiltersFromDb()
  watch([() => landStore.defaultLayers, aprsSourceConfigured], ([layers, hasSource]) => {
    _aprsControl?.setVisible(hasSource && layers.includes('aprs'))
  })
  watch(
    () => landStore.defaultLayers,
    (layers) => {
      _repeatersControl?.setVisible(layers.includes('repeaters'))
    },
  )
  // Settings › LAND › Map Layers flips the store flags directly; the controls
  // own polling/loading and the rail button state, so each follows its flag
  // (a no-op when the control itself made the change).
  watch(
    () => landStore.aprsLayerVisible,
    (visible) => _aprsControl?.setVisible(aprsSourceConfigured.value && visible),
  )
  watch(
    () => landStore.repeatersLayerVisible,
    (visible) => _repeatersControl?.setVisible(visible),
  )

  // Keep the location marker and the grid's "my square" in sync with the live fix.
  watch(
    userLocation,
    (location) => {
      _gridLocatorControl?.setUserPosition(location ? [location.lon, location.lat] : null)
      if (!location) {
        _locationMarker.remove()
        return
      }
      _locationMarker.update(location.lon, location.lat)
    },
    { immediate: true },
  )

  // The rings follow the chosen origin, not the operator. A null origin (no
  // location set, or a pinned SDR host with no position yet) hides them, which is
  // the same rule as before — it just now has three ways of being satisfied.
  watch(ringOrigin, (origin) => _rangeRingsControl?.setOrigin(origin), { immediate: true })

  // Place names are shared across domains, so this map follows the store too —
  // whether the change came from its own rail button, the Air map, or Settings.
  watch(
    () => basemapStore.layers.names,
    (on) => _namesControl?.setVisible(on),
  )
  watch(
    () => basemapStore.layers.terrain,
    (on) => _terrainControl?.setVisible(on),
  )
  // Roads are a shared base-map layer too: follow the store whether the change
  // came from this map's rail, another map, or Settings › Map › Map Layers.
  watch(
    () => basemapStore.layers.roads,
    (on) => _roadsControl?.setVisible(on),
  )
})

onUnmounted(() => {
  ctxMenu.detach(_map)
  _rangeRingsControl?.onRemove()
  _gridLocatorControl?.onRemove()
  _gridLocatorControl = null
  _aprsControl?.onRemove()
  _repeatersControl?.onRemove()
  _namesControl?.onRemove()
  _roadsControl?.onRemove()
  _terrainControl?.onRemove()
  _sdrManagerSitesControl?.onRemove()
  _sdrManagerSitesControl = null
  _locationMarker.remove()
  _rangeRingsControl = _aprsControl = null
  _repeatersControl = null
  _namesControl = _roadsControl = _terrainControl = null
})

function onStyleLoaded(m: Map) {
  const desiredStyle = styleUrl.value
  if (_initialStyleUrl !== null && _initialStyleUrl !== desiredStyle) {
    setMapStyle(m, desiredStyle)
  }
  _initialStyleUrl = null
  // A fresh style ships with its own layer visibilities, so re-assert the
  // base-map toggles every time one loads.
  _namesControl?.applyVisibility()
  _roadsControl?.applyVisibility()
  basemapLayerSync.apply()
  _terrainControl?.initLayers()
  // setStyle drops the rings' sources and layers too; rebuild them so they
  // survive a palette change and pick up that palette's stroke.
  _rangeRingsControl?._initRings()
  // The grid's layers go with the old style too, and its ink follows the palette.
  _gridLocatorControl?.initLayers()
  offlineTierRefresh.applyCurrentVersion()
}
</script>
