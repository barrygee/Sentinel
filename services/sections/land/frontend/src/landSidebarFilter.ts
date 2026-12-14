import { useLandStore, type LandLayer } from './stores/land'
import type {
  SidebarFilterSubTab,
  SidebarFilterSubTabs,
} from '@sentinel/shell-api/shell/sidebarRegistry'
import LandFilterSubTabIcon from './LandFilterSubTabIcon.vue'
import {
  APRS_CATEGORIES,
  APRS_CATEGORY_LABELS,
  APRS_PARENT_TAB_ID,
  APRS_TAB_PREFIX,
  aprsCategoryOfTab,
} from './utils/aprsCategory'

/**
 * Land's FILTER rail sub-tabs (F2 — moved out of MapSidebar): APRS, then
 * REPEATERS, as two peers. APRS is a parent: choosing it draws the APRS layer
 * with ALL APRS selected and opens its types (ALL APRS, stations, weather,
 * objects, telemetry) beneath it as nested sub-buttons. Any APRS type draws
 * the APRS layer narrowed to that type; REPEATERS draws the repeater layer.
 * One layer at a time (each is hundreds of markers), saved as
 * `land.defaultLayers` at once.
 *
 * Clicking APRS again while it is the layer on show folds the types away
 * (and once more opens them), as a group header would; the chosen type stays.
 *
 * The APRS buttons stay usable off grid even before an SDR is designated
 * under Settings › LAND › Off Grid APRS SDR: choosing one covers the map with
 * the no-data card, rails still up, saying what is missing (`LandSourceNotice`).
 */
export const landSidebarFilter: SidebarFilterSubTabs = {
  tabs() {
    // The types are sub-buttons of APRS: shown only while APRS is the layer on
    // the map, so REPEATERS doesn't sit below a column of APRS types, and only
    // while the operator hasn't folded them away.
    const landStore = useLandStore()
    const showAprsTypes = landStore.activeLayer === 'aprs' && landStore.aprsTypesExpanded
    const aprsTypeTabs: SidebarFilterSubTab[] = showAprsTypes
      ? APRS_CATEGORIES.map((category) => ({
          id: `${APRS_TAB_PREFIX}${category}`,
          label: APRS_CATEGORY_LABELS[category],
          nested: true,
        }))
      : []
    return [
      { id: APRS_PARENT_TAB_ID, label: 'APRS' },
      ...aprsTypeTabs,
      { id: 'repeaters', label: 'REPEATERS' },
    ]
  },
  isActive(id) {
    const landStore = useLandStore()
    const category = aprsCategoryOfTab(id)
    if (category !== null) {
      return landStore.activeLayer === 'aprs' && landStore.aprsCategory === category
    }
    // APRS (the parent) and REPEATERS are lit while their layer is drawn.
    return landStore.activeLayer === id
  },
  select(id) {
    const landStore = useLandStore()
    const category = aprsCategoryOfTab(id)
    if (id === APRS_PARENT_TAB_ID) {
      if (landStore.activeLayer === 'aprs') {
        // Already showing APRS: the parent is a group header, so fold or open.
        landStore.setAprsTypesExpanded(!landStore.aprsTypesExpanded)
        return
      }
      // Arriving at APRS starts on everything, with the types in view.
      landStore.setAprsTypesExpanded(true)
      landStore.setAprsCategory('all')
    } else if (category !== null) {
      landStore.setAprsCategory(category)
    }
    const layer: LandLayer =
      id === APRS_PARENT_TAB_ID || category !== null ? 'aprs' : (id as LandLayer)
    landStore.selectLayer(layer)
    void landStore.persistDefaultLayers()
  },
  icon: LandFilterSubTabIcon,
}
