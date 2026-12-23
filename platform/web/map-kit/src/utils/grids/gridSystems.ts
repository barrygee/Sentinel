import { bngGridSystem } from '@sentinel/map-kit/utils/grids/bngGridSystem'
import type { GridSystem, GridSystemId } from '@sentinel/map-kit/utils/grids/gridSystem'
import { maidenheadGridSystem } from '@sentinel/map-kit/utils/grids/maidenhead'

/** Every grid the GRID menu offers, in menu order: Maidenhead, British National Grid. */
export const GRID_SYSTEMS: readonly GridSystem[] = [maidenheadGridSystem, bngGridSystem]

/** The grid with an id, or null when there is no id or this version doesn't have that grid. */
export function gridSystemForId(id: GridSystemId | null): GridSystem | null {
  return GRID_SYSTEMS.find((gridSystem) => gridSystem.id === id) ?? null
}
