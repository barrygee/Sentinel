import { bngGridSystem } from '@sentinel/map-kit/utils/grids/bngGridSystem'
import { garsGridSystem } from '@sentinel/map-kit/utils/grids/gars'
import type { GridSystem, GridSystemId } from '@sentinel/map-kit/utils/grids/gridSystem'
import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'
import { mgrsGridSystem } from '@sentinel/map-kit/utils/grids/mgrsGridSystem'
import { usngGridSystem } from '@sentinel/map-kit/utils/grids/usng'

/**
 * Every grid the GRID menu offers, in menu order: Maidenhead, British National
 * Grid, MGRS, USNG, GARS.
 */
export const GRID_SYSTEMS: readonly GridSystem[] = [
  maidenheadGridSystem,
  bngGridSystem,
  mgrsGridSystem,
  usngGridSystem,
  garsGridSystem,
]

/** The grid with an id, or null when there is no id or this version doesn't have that grid. */
export function gridSystemForId(id: GridSystemId | null): GridSystem | null {
  return GRID_SYSTEMS.find((gridSystem) => gridSystem.id === id) ?? null
}
