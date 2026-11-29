import { computed, watch, type ComputedRef, type Ref } from 'vue'
import type { FilterPanelItem } from '@sentinel/ui/base/BaseFilterPanel.vue'
import {
  ALL_SATELLITES_CATEGORY,
  categoriesPresent,
  filterSatellites,
  groupByCategory,
  satOptionLabel,
  satSecondary,
} from './satelliteSearch'
import type { SatEntry } from './spaceFilterTypes'

/** What `useSatelliteFilterResults` needs from the pane. */
export interface SatelliteFilterResultsOptions {
  /** Every loaded satellite. */
  satellites: Ref<SatEntry[]>
  /** The search text. */
  query: Ref<string>
  /** The selected rail sub-tab's category. */
  filterCategory: Ref<string>
  /** The expanded satellite's NORAD id ('' when none is). */
  expandedNoradId: Ref<string>
  /** Publishes the categories that have satellites, for the rail sub-tabs. */
  setAvailableCategories: (categories: string[]) => void
  /** Selects a category. */
  setFilterCategory: (category: string) => void
}

/** What `useSatelliteFilterResults` returns. */
export interface SatelliteFilterResults {
  /** The rows shown, in display order. */
  items: ComputedRef<FilterPanelItem[]>
  /** The expanded satellite's record. */
  expandedSat: ComputedRef<SatEntry | undefined>
}

/**
 * The Space FILTER pane's rows. Browsing (no search text), they are the
 * selected sub-tab's satellites: one category, or every category under ALL
 * SATELLITES. Searching, they are the matches from every category whichever
 * sub-tab is selected, so a satellite is found without knowing its category.
 * Also keeps the rail's category sub-tabs in step with the loaded set, and
 * falls back to ALL SATELLITES when the selected category is empty or gone.
 */
export function useSatelliteFilterResults(
  options: SatelliteFilterResultsOptions,
): SatelliteFilterResults {
  const { satellites, query, filterCategory, expandedNoradId } = options

  const groupedResults = computed(() =>
    groupByCategory(filterSatellites(satellites.value, query.value)),
  )

  // From the FULL loaded set (not the text-filtered results) so the rail
  // sub-tab set stays stable as you type. Defaulting/repairing the selection
  // here means the panel always shows a valid sub-tab: ALL SATELLITES on first
  // load, or when the selected category vanished.
  const availableCategories = computed<string[]>(() => categoriesPresent(satellites.value))
  watch(
    availableCategories,
    (categories) => {
      options.setAvailableCategories(categories)
      const selected = filterCategory.value
      if (selected !== ALL_SATELLITES_CATEGORY && !categories.includes(selected)) {
        options.setFilterCategory(ALL_SATELLITES_CATEGORY)
      }
    },
    { immediate: true },
  )

  // Every category's matches, in category order (each capped by groupByCategory),
  // while searching or under ALL SATELLITES; otherwise the selected category's.
  // Empty when nothing matches, which the panel shows as a no-results message.
  const shownSatellites = computed<SatEntry[]>(() => {
    if (query.value.trim() || filterCategory.value === ALL_SATELLITES_CATEGORY) {
      return groupedResults.value.flatMap((group) => group.sats)
    }
    return groupedResults.value.find((group) => group.cat === filterCategory.value)?.sats ?? []
  })

  // NORAD ids are digits, so they serve as the panel's element-id tokens unchanged.
  const items = computed<FilterPanelItem[]>(() =>
    shownSatellites.value.map((sat) => ({
      key: sat.norad_id,
      primary: sat.name || sat.norad_id,
      secondary: satSecondary(sat),
      optionLabel: satOptionLabel(sat, expandedNoradId.value === sat.norad_id),
    })),
  )

  // Read only from inside the accordion, which the panel renders only for the
  // expanded row, so this always resolves — taken from the full loaded set
  // rather than the filtered group so it holds however the list is narrowed.
  const expandedSat = computed<SatEntry | undefined>(() =>
    satellites.value.find((sat) => sat.norad_id === expandedNoradId.value),
  )

  return { items, expandedSat }
}
