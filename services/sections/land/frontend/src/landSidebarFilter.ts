import { useLandStore, type LandLayer } from './stores/land'
import type {
  SidebarFilterSubTab,
  SidebarFilterSubTabs,
} from '@sentinel/shell-api/shell/sidebarRegistry'
import LandFilterSubTabIcon from './LandFilterSubTabIcon.vue'
import {
  APRS_CATEGORIES,
  APRS_CATEGORY_LABELS,
  APRS_TAB_PREFIX,
  aprsCategoryOfTab,
} from './utils/aprsCategory'

/**
 * Land's FILTER rail sub-tabs (F2 — moved out of MapSidebar): ALL APRS, then
 * REPEATERS. While the APRS layer is shown, its types (stations, weather,
 * objects, telemetry) open beneath ALL APRS as nested sub-buttons. Any APRS
 * button draws the APRS layer narrowed to that type; REPEATERS draws the
 * repeater layer. One layer at a time (each is hundreds of
 * markers), saved as `land.defaultLayers` at once.
 *
 * Clicking ALL APRS again while it is the button on show folds the types away
 * (and once more opens them), as a group header would.
 *
 * The APRS buttons stay usable off grid even before an SDR is designated
 * under Settings › LAND › Off Grid APRS SDR, as AIR's are: choosing one dims
 * the map and says what is missing (`LandSourceNotice`).
 */

export const landSidebarFilter: SidebarFilterSubTabs = {
  tabs() {
    // The types are sub-buttons of ALL APRS: shown only while APRS is the
    // layer on the map, so REPEATERS doesn't sit below a column of APRS types,
    // and only while the operator hasn't folded them away.
    const landStore = useLandStore()
    const showAprsTypes = landStore.activeLayer === 'aprs' && landStore.aprsTypesExpanded
    const shownCategories = APRS_CATEGORIES.filter(
      (category) => category === 'all' || showAprsTypes,
    )
    const aprsTabs: SidebarFilterSubTab[] = shownCategories.map((category) => ({
      id: `${APRS_TAB_PREFIX}${category}`,
      label: APRS_CATEGORY_LABELS[category],
      ...(category === 'all' ? {} : { nested: true }),
    }))
    return [...aprsTabs, { id: 'repeaters', label: 'REPEATERS' }]
  },
  isActive(id) {
    const landStore = useLandStore()
    const category = aprsCategoryOfTab(id)
    if (category !== null) {
      return landStore.activeLayer === 'aprs' && landStore.aprsCategory === category
    }
    return landStore.activeLayer === id
  },
  select(id) {
    const landStore = useLandStore()
    const category = aprsCategoryOfTab(id)
    if (category !== null) {
      const allAprsAlreadyShown =
        category === 'all' && landStore.activeLayer === 'aprs' && landStore.aprsCategory === 'all'
      // ALL APRS a second time is the group header folding or opening; any
      // other APRS choice opens the types so the chosen one stays in view.
      landStore.setAprsTypesExpanded(allAprsAlreadyShown ? !landStore.aprsTypesExpanded : true)
      landStore.setAprsCategory(category)
    }
    const layer: LandLayer = category !== null ? 'aprs' : (id as LandLayer)
    landStore.selectLayer(layer)
    void landStore.persistDefaultLayers()
  },
  icon: LandFilterSubTabIcon,
}
