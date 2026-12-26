<template>
  <div id="map-wrap" data-domain="comms">
    <h1 class="sr-only">Comms domain</h1>
    <MapTilesGate domain="comms">
      <CommsSourceNotice
        :kiss="commsStore.aprsKiss"
        :aprs-shown="commsStore.activeLayer === 'aprs'"
        :mesh-shown="meshShown"
        :mesh-status="meshStatus"
      />
      <MapLibreMap
        ref="mapRef"
        :style-url="styleUrl"
        region-label="Comms domain map"
        :region-description="regionDescription"
        :center="commsStore.mapCenter ?? [-2, 54]"
        :zoom="commsStore.mapZoom ?? 6"
        @map-created="onMapCreated"
        @style-loaded="onStyleLoaded"
      />
      <CommsSideMenu
        :zoom-in="zoomIn"
        :zoom-out="zoomOut"
        :go-to-location="goToLocation"
        :toggle-range-rings="toggleRangeRings"
        :range-rings-active="rangeRingsActive"
        :select-grid="selectGrid"
        :selected-grid="selectedGrid"
        :user-position="userPosition"
        :location-active="locationActive"
      />
      <!-- msb-pane-search lives in MapSidebar, a sibling of <RouterView> in
           App.vue — see useSidebarPaneTarget for why this waits rather than
           teleporting unconditionally. -->
      <Teleport v-if="searchPaneReady" :to="sidebarPaneSelector('search')">
        <CommsFilter :mesh-status="meshStatus" />
      </Teleport>
    </MapTilesGate>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, onMounted, onUnmounted, watch, toRef } from 'vue'
import type { Map } from 'maplibre-gl'
import { basemapStyleUrl, setMapStyle } from '@sentinel/map-kit/utils/mapStyle'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { useCommsStore, isCommsLayer } from './stores/comms'
import CommsSourceNotice from './CommsSourceNotice.vue'
import MapTilesGate from '@sentinel/shell-api/overlays/MapTilesGate.vue'
import { useRepeatersStore } from './stores/repeaters'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useRangeRingOrigin } from '@sentinel/map-kit/composables/useRangeRingOrigin'
import { useMapGrid } from '@sentinel/map-kit/composables/useMapGrid'
import { useMapContextMenu } from '@sentinel/map-kit/composables/useMapContextMenu'
import { useWorldOutline } from '@sentinel/map-kit/composables/useWorldOutline'
import { useOfflineTierRefresh } from '@sentinel/map-kit/composables/useOfflineTierRefresh'
import { useBasemapLayerSync } from '@sentinel/map-kit/composables/useBasemapLayerSync'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useMeshStatus } from '@sentinel/meshcore/composables/useMeshStatus'
import { useMeshStore } from '@sentinel/meshcore/stores/meshStore'
import { useMeshFeed } from '@sentinel/meshcore/composables/useMeshFeed'
import { useMeshMapLayers } from '@sentinel/meshcore/composables/useMeshMapLayers'
import { MESH_LAYER_IDS } from '@sentinel/meshcore/map/meshLayerIds'
import { commsMeshApi, meshGroundFor } from './composables/commsMesh'
import { commsMapCoveredEdges, useMeshMapReveal } from './composables/useMeshMapReveal'
import MapLibreMap from '@sentinel/map-kit/MapLibreMap.vue'
import CommsSideMenu from './CommsSideMenu.vue'
import CommsFilter from './CommsFilter.vue'
import { sidebarPaneSelector } from '@sentinel/shell-api/constants/sidebarPanes'
import { useSidebarPaneTarget } from '@sentinel/shell-api/composables/useSidebarPaneTarget'
import { UserLocationMarker } from '@sentinel/map-kit/UserLocationMarker'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { AprsStationsControl } from './controls/aprs/AprsStationsControl'
import { AprsRouteLayers } from './controls/aprs-routes/AprsRouteLayers'
import { useAprsReceiverPosition } from './composables/useAprsReceiverPosition'
import { RepeatersControl } from './controls/repeaters/RepeatersControl'
import { CoordinateGridControl } from '@sentinel/map-kit/controls/coordinate-grid/CoordinateGridControl'
import { CommsRangeRingsControl } from '@sentinel/map-kit/controls/range-rings/CommsRangeRingsControl'
import { NamesToggleControl } from '@sentinel/map-kit/controls/names/NamesToggleControl'
import { SdrManagerSitesControl } from '@sentinel/map-kit/controls/sdr-manager-sites/SdrManagerSitesControl'
import { RoadsToggleControl } from '@sentinel/map-kit/controls/roads/RoadsToggleControl'

/** Zoom level the map flies to when centring on the user's location. */
const LOCATE_ZOOM = 10

const themeStore = useThemeStore()
const commsStore = useCommsStore()
const repeatersStore = useRepeatersStore()
const basemapStore = useBasemapStore()
const sdrManagerSitesStore = useSdrManagerSitesStore()
const settingsStore = useSettingsStore()
const mapRef = ref<InstanceType<typeof MapLibreMap> | null>(null)
const { ready: searchPaneReady } = useSidebarPaneTarget('search')

// The MeshCore live map (ADR 0012): its sources' status is read while MESH is
// the layer on show, for the no-source card and the live log.
const meshShown = computed(() => commsStore.activeLayer === 'mesh')
const { status: meshStatus } = useMeshStatus(commsMeshApi, meshShown)
// With no source set the no-source card covers the map, so there is nothing to follow.
const meshFeedWanted = computed(() => meshShown.value && meshStatus.value?.configured === true)
const meshStore = useMeshStore()
watch(
  () => commsStore.meshTraffic,
  (traffic) => {
    meshStore.retainedShown = traffic === 'retained'
  },
  { immediate: true },
)
useMeshFeed(commsMeshApi, meshFeedWanted)
const meshGround = computed(() => meshGroundFor(themeStore.mapTheme))
const meshMapLayers = useMeshMapLayers({
  visible: meshShown,
  ground: meshGround,
  labelFields: toRef(commsStore, 'meshLabelFields'),
  labelFonts: { latin: 'Barlow Condensed Medium', other: 'Noto Sans Regular' },
  coveredEdges: commsMapCoveredEdges,
})
useMeshMapReveal(() => _map)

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

// Where APRS is received: the end of every route, and what range is measured from.
watch(useAprsReceiverPosition(), commsStore.setAprsReceiverPosition, { immediate: true })

// Right-click "SET LOCATION" menu (matches the Air/Space maps). Setting a
// location dispatches sentinel:setUserLocation, which useUserLocation handles
// app-wide; the marker then follows via the userLocation watcher.
const ctxMenu = useMapContextMenu()

let _map: Map | null = null
let _initialStyleUrl: string | null = null
let _aprsControl: AprsStationsControl | null = null
let _aprsRouteLayers: AprsRouteLayers | null = null
let _repeatersControl: RepeatersControl | null = null
let _rangeRingsControl: CommsRangeRingsControl | null = null
let _gridControl: CoordinateGridControl | null = null
let _namesControl: NamesToggleControl | null = null
// SDR host sites are plotted on every domain map, this one included — see
// SdrManagerSitesControl. No side-menu button: the sites are always shown.
let _sdrManagerSitesControl: SdrManagerSitesControl | null = null
let _roadsControl: RoadsToggleControl | null = null

// Borders have no rail button: Settings › Map is their only switch, and
// this map follows it through the shared basemap store.
const basemapLayerSync = useBasemapLayerSync(() => _map, ['borders'])

// Reload the basemap tiles when a download job completes — see the
// composable's doc.
const offlineTierRefresh = useOfflineTierRefresh(() => _map)

// Land and sea outside the downloaded areas, which would otherwise be blank.
const worldOutline = useWorldOutline(() => _map)

// Reactive toggle state backing the rail's range-rings button.
const rangeRingsActive = ref(false)
// The coordinate grid chosen in the rail's GRID menu, saved for this map. The
// second key is the on/off switch from when Maidenhead was the only grid.
const { selectedGrid, selectedGridSystem, selectGrid } = useMapGrid(
  'sentinel_comms_mapGrid',
  'sentinel_comms_maidenheadGrid',
)
watch(selectedGridSystem, (gridSystem) => _gridControl?.setGridSystem(gridSystem))
// The operator's position, which the GRID menu turns into a reference per grid.
const userPosition = computed(getUserLocation)
const regionDescription = computed(() => {
  const grid = selectedGridSystem.value
  return (
    'Interactive map of MeshCore mesh traffic, APRS stations and UK amateur-radio repeaters, ' +
    (grid
      ? `with the ${grid.accessibleLabel} grid shown. `
      : 'with an optional coordinate grid. ') +
    'The same items are listed in accessible data tables.'
  )
})
const locationActive = computed(() => userLocation.value !== null)

const styleUrl = computed(() => basemapStyleUrl(themeStore.mapTheme))

// A theme change swaps the basemap; `onStyleLoaded` re-asserts the layer
// toggles once the new style has loaded.
function syncStyleToState(): void {
  if (!_map) return
  worldOutline.onStyleReplaced()
  setMapStyle(_map, styleUrl.value)
}

watch(() => themeStore.mapTheme, syncStyleToState)

function onMapCreated(m: Map) {
  _map = m
  _initialStyleUrl = styleUrl.value
  worldOutline.load()

  // The map features are IControls that own their layers/markers. We init them
  // directly (onAdd) rather than adding their default buttons — the side menu
  // owns the visible controls — and hide the native control corner.
  _rangeRingsControl = new CommsRangeRingsControl(ringOrigin.value)
  _gridControl = new CoordinateGridControl('comms-grid', MESH_LAYER_IDS)
  _gridControl.setGridSystem(selectedGridSystem.value)
  // The position is often known before the map exists, and then never changes.
  _gridControl.setUserPosition(getUserLocation())
  _aprsControl = new AprsStationsControl(commsStore)
  _aprsRouteLayers = new AprsRouteLayers(commsStore)
  _repeatersControl = new RepeatersControl(commsStore, repeatersStore)
  // Location names and roads are shared base-map layers driven by the
  // cross-domain basemap store, so Comms shows whatever the other domains were
  // last set to. Roads has no button of its own — the control exists purely to
  // apply the stored visibility to this map's style.
  _namesControl = new NamesToggleControl(basemapStore)
  _roadsControl = new RoadsToggleControl(basemapStore)
  _sdrManagerSitesControl = new SdrManagerSitesControl(sdrManagerSitesStore, settingsStore, {
    // The operator's own position joins the grouping pass, so an SDR host sitting
    // on top of it collapses into a count instead of two marks smearing
    // together; the marker is handed over so the count can stand in for it.
    getUserLocation,
    userMarker: _locationMarker,
  })
  _sdrManagerSitesControl.onAdd(m)
  _rangeRingsControl.onAdd(m)
  _gridControl.onAdd(m)
  _aprsControl.onAdd(m)
  _aprsRouteLayers.onAdd(m)
  _repeatersControl.onAdd(m)
  _namesControl.onAdd(m)
  _roadsControl.onAdd(m)
  // Both layers start per the comms.defaultLayers config. With no APRS
  // source designated, CommsSourceNotice covers the map with the no-data card
  // while APRS is chosen; REPEATERS needs no source and shows as usual.
  _aprsControl.setVisible(commsStore.defaultLayers.includes('aprs'))
  _repeatersControl.setVisible(commsStore.defaultLayers.includes('repeaters'))
  // MESH's layers follow its flag by themselves (useMeshMapLayers).
  commsStore.setMeshLayerVisible(commsStore.defaultLayers.includes('mesh'))
  rangeRingsActive.value = _rangeRingsControl.visible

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

/** Re-read the Comms layer settings after an app-config JSON upload, so the
 *  map (and the sidebar's layer tabs) show what the uploaded file says. */
async function hydrateLayersFromDb(): Promise<void> {
  await Promise.all([commsStore.hydrateDefaultLayers(), repeatersStore.hydrateFiltersFromDb()])
  const [layer] = commsStore.defaultLayers
  if (isCommsLayer(layer)) commsStore.selectLayer(layer)
}
useDocumentEvent('sentinel:config-uploaded', () => void hydrateLayersFromDb())

onMounted(() => {
  // Load the default-layers config, then apply it to the APRS layer (and keep it
  // in sync if the config changes).
  void commsStore.hydrateDefaultLayers()
  void repeatersStore.hydrateFiltersFromDb()
  watch(
    () => commsStore.defaultLayers,
    (layers) => {
      _aprsControl?.setVisible(layers.includes('aprs'))
      _repeatersControl?.setVisible(layers.includes('repeaters'))
      commsStore.setMeshLayerVisible(layers.includes('mesh'))
    },
  )
  // Settings › COMMS › Map Layers flips the store flags directly; the controls
  // own polling/loading and the rail button state, so each follows its flag
  // (a no-op when the control itself made the change).
  watch(
    () => commsStore.aprsLayerVisible,
    (visible) => _aprsControl?.setVisible(visible),
  )
  watch(
    () => commsStore.repeatersLayerVisible,
    (visible) => _repeatersControl?.setVisible(visible),
  )

  // Keep the location marker and the grid's "my square" in sync with the live fix.
  watch(
    userLocation,
    (location) => {
      _gridControl?.setUserPosition(location ? [location.lon, location.lat] : null)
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
  // Roads are a shared base-map layer too: follow the store whether the change
  // came from this map's rail, another map, or Settings › Map › Map Layers.
  watch(
    () => basemapStore.layers.roads,
    (on) => _roadsControl?.setVisible(on),
  )
})

// Before the map itself is torn down, so opening Comms again resumes where the
// operator left it, as the Air, Space and Sea maps do.
onBeforeUnmount(() => {
  meshMapLayers.detach()
  if (!_map) return
  const center = _map.getCenter()
  commsStore.saveMapState([center.lng, center.lat], _map.getZoom())
})

onUnmounted(() => {
  ctxMenu.detach(_map)
  // The outline may still be loading: with no map it is dropped on arrival.
  _map = null
  _rangeRingsControl?.onRemove()
  _gridControl?.onRemove()
  _gridControl = null
  _aprsControl?.onRemove()
  _aprsRouteLayers?.onRemove()
  _aprsRouteLayers = null
  _repeatersControl?.onRemove()
  _namesControl?.onRemove()
  _roadsControl?.onRemove()
  _sdrManagerSitesControl?.onRemove()
  _sdrManagerSitesControl = null
  _locationMarker.remove()
  _rangeRingsControl = _aprsControl = null
  _repeatersControl = null
  _namesControl = _roadsControl = null
})

function onStyleLoaded(m: Map) {
  const desiredStyle = styleUrl.value
  if (_initialStyleUrl !== null && _initialStyleUrl !== desiredStyle) {
    setMapStyle(m, desiredStyle)
  } else {
    worldOutline.onStyleLoaded()
  }
  _initialStyleUrl = null
  // A fresh style ships with its own layer visibilities, so re-assert the
  // base-map toggles every time one loads.
  _namesControl?.applyVisibility()
  _roadsControl?.applyVisibility()
  basemapLayerSync.apply()
  // setStyle drops the rings' sources and layers too; rebuild them so they
  // survive a palette change and pick up that palette's stroke.
  _rangeRingsControl?._initRings()
  // So do the selected APRS station's route layers.
  _aprsRouteLayers?.initLayers()
  // The grid's layers go with the old style too, and its ink follows the palette.
  _gridControl?.initLayers()
  // After the grid, which then lifts the mesh above its dimming (MESH_LAYER_IDS).
  meshMapLayers.onStyleLoaded(m)
  offlineTierRefresh.applyCurrentVersion()
}
</script>
