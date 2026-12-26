import { describe, expect, it } from 'vitest'
import type { MapTheme } from '@sentinel/shell-api/stores/theme'
import { COMMS_MESH_API_BASE, commsMeshApi, meshGroundFor } from './commsMesh'

/** What COMMS gives the MeshCore package: its API's address and its basemap's kind. */
describe('commsMesh', () => {
  it('points the client at COMMS’s own mesh API', () => {
    expect(COMMS_MESH_API_BASE).toBe('/api/comms/mesh')
    expect(commsMeshApi.baseUrl).toBe(COMMS_MESH_API_BASE)
  })

  it.each<[MapTheme, string]>([
    ['light', 'bright'],
    ['night', 'night'],
    ['dark', 'dark'],
    ['mint', 'mint'],
  ])('draws the mesh on the %s theme as on %s ground', (theme, ground) => {
    expect(meshGroundFor(theme)).toBe(ground)
  })
})
