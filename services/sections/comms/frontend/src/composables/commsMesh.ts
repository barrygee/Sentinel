import { createMeshApi } from '@sentinel/meshcore/api/meshApi'
import type { MeshGround } from '@sentinel/meshcore/map/meshPalette'
import type { MapTheme } from '@sentinel/shell-api/stores/theme'

/**
 * Where COMMS mounts the MeshCore live map's API (`sentinel_comms.services.mesh`,
 * ADR 0012). The `@sentinel/meshcore` package is given this base; the
 * standalone app gives it `/api/mesh` instead.
 */
export const COMMS_MESH_API_BASE = '/api/comms/mesh'

/** COMMS's one MeshCore API client. */
export const commsMeshApi = createMeshApi(COMMS_MESH_API_BASE)

/** The ground the mesh is drawn for on each of Sentinel's basemaps. */
export function meshGroundFor(mapTheme: MapTheme): MeshGround {
  if (mapTheme === 'light') return 'bright'
  return mapTheme === 'night' ? 'night' : 'dark'
}
