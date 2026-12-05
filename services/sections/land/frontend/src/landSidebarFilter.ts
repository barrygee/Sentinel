import { useLandStore, type LandLayer } from './stores/land'
import { readAprsSource } from './composables/aprsSource'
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
 * Land's FILTER rail sub-tabs (F2 — moved out of MapSidebar): one button per
 * APRS type, ALL first — like Air, Sea and Space's categories — then
 * REPEATERS. Any APRS button draws the APRS layer narrowed to that type;
 * REPEATERS draws the repeater layer. One layer at a time (each is hundreds of
 * markers), saved as `land.defaultLayers` at once.
 *
 * APRS always has a source online (APRS-IS). Off grid it has one only once an
 * SDR is designated under Settings › LAND › Off Grid APRS SDR; until then the
 * APRS buttons are disabled rather than offering a layer that could only be
 * empty.
 */

export const landSidebarFilter: SidebarFilterSubTabs = {
  tabs() {
    const aprsSourceConfigured = readAprsSource().hasSource
    const aprsTabs: SidebarFilterSubTab[] = APRS_CATEGORIES.map((category) => ({
      id: `${APRS_TAB_PREFIX}${category}`,
      label: aprsSourceConfigured
        ? APRS_CATEGORY_LABELS[category]
        : `${APRS_CATEGORY_LABELS[category]} — NO SDR SET`,
      disabled: !aprsSourceConfigured,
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
    if (category !== null) landStore.setAprsCategory(category)
    const layer: LandLayer = category !== null ? 'aprs' : (id as LandLayer)
    landStore.selectLayer(layer)
    void landStore.persistDefaultLayers()
  },
  icon: LandFilterSubTabIcon,
}
