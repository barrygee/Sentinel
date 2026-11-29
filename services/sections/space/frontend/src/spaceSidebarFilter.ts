import { useSpaceStore } from './stores/space'
import { SATELLITE_CATEGORY_SECTION_LABELS } from './utils/satelliteUtils'
import { ALL_SATELLITES_CATEGORY } from './filter/satelliteSearch'
import type { SidebarFilterSubTabs } from '@sentinel/shell-api/shell/sidebarRegistry'
import SpaceFilterSubTabIcon from './SpaceFilterSubTabIcon.vue'

/**
 * Space's FILTER rail sub-tabs (F2 — moved out of MapSidebar): ALL SATELLITES
 * first, as Air leads with ALL AIRCRAFT, then one per satellite category that
 * currently has satellites (published by SpaceFilter into the store). With no
 * satellites loaded there are no tabs at all.
 */
export const spaceSidebarFilter: SidebarFilterSubTabs = {
  tabs: () => {
    const categories = useSpaceStore().spaceAvailableCategories
    if (categories.length === 0) return []
    return [
      { id: ALL_SATELLITES_CATEGORY, label: 'ALL SATELLITES' },
      ...categories.map((category) => ({
        id: category,
        label:
          SATELLITE_CATEGORY_SECTION_LABELS[category] || category.replace(/_/g, ' ').toUpperCase(),
      })),
    ]
  },
  isActive: (id) => useSpaceStore().spaceFilterCategory === id,
  select: (id) => useSpaceStore().setSpaceFilterCategory(id),
  icon: SpaceFilterSubTabIcon,
}
