import { computed, type ComputedRef } from 'vue'
import { usePersistedRef } from '@sentinel/shell-api/stores/_persist'
import type { GridSystem, GridSystemId } from '@sentinel/map-kit/utils/grids/gridSystem'
import { gridSystemForId } from '@sentinel/map-kit/utils/grids/gridSystems'

/** What is stored while no grid is selected. */
const NO_GRID = 'off'

/** What the former Maidenhead switch stored while it was on. */
const FORMER_SWITCH_ON = '1'

/** A map's grid selection and the way to change it. */
export interface MapGridSelection {
  /** The grid showing, or null when the grid is off. */
  selectedGrid: ComputedRef<GridSystemId | null>
  /** The same grid as the system the map draws. */
  selectedGridSystem: ComputedRef<GridSystem | null>
  /** Show a grid in place of any other; selecting the one showing turns it off. */
  selectGrid: (id: GridSystemId) => void
}

/** A stored value this version can show: a grid it has, or off. */
function isStoredSelection(value: unknown): value is GridSystemId | typeof NO_GRID {
  return value === NO_GRID || gridSystemForId(value as GridSystemId) !== null
}

/**
 * Carry over the on/off switch from when Maidenhead was the only grid, then
 * delete it, so this runs once per browser. A selection already saved wins.
 */
function migrateFormerMaidenheadSwitch(storageKey: string, formerSwitchKey: string): void {
  try {
    const formerSwitch = localStorage.getItem(formerSwitchKey)
    if (formerSwitch === null) return
    if (formerSwitch === FORMER_SWITCH_ON && localStorage.getItem(storageKey) === null) {
      localStorage.setItem(storageKey, JSON.stringify('maidenhead'))
    }
    localStorage.removeItem(formerSwitchKey)
  } catch {
    /* storage is blocked — the grid starts off */
  }
}

/**
 * Which coordinate grid a map shows: one at a time, or none (the default). The
 * choice is kept in this browser under the key the map passes.
 *
 * @param storageKey localStorage key for this map's selection
 * @param formerMaidenheadSwitchKey key of this map's former Maidenhead on/off
 *   switch, if it had one
 */
export function useMapGrid(
  storageKey: string,
  formerMaidenheadSwitchKey?: string,
): MapGridSelection {
  if (formerMaidenheadSwitchKey !== undefined) {
    migrateFormerMaidenheadSwitch(storageKey, formerMaidenheadSwitchKey)
  }
  const storedSelection = usePersistedRef<GridSystemId | typeof NO_GRID>(
    storageKey,
    NO_GRID,
    isStoredSelection,
  )
  const selectedGrid = computed(() =>
    storedSelection.value === NO_GRID ? null : storedSelection.value,
  )
  const selectedGridSystem = computed(() => gridSystemForId(selectedGrid.value))

  function selectGrid(id: GridSystemId): void {
    storedSelection.value = storedSelection.value === id ? NO_GRID : id
  }

  return { selectedGrid, selectedGridSystem, selectGrid }
}
