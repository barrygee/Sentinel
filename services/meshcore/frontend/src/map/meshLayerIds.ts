/** The ids of the map layers the mesh is drawn with. */
export const MESH_LAYER = {
  links: 'mesh-links',
  nodeNames: 'mesh-node-names',
  hoveredNodeName: 'mesh-hovered-node-name',
  nodes: 'mesh-nodes',
  // Labels without a symbol go over the nodes, to cover the one each stands for.
  bareNodeNames: 'mesh-bare-node-names',
  hoveredBareNodeName: 'mesh-hovered-bare-node-name',
  trails: 'mesh-packet-trails',
  uncertainTrails: 'mesh-packet-uncertain-trails',
  marks: 'mesh-packet-marks',
  packets: 'mesh-packets',
} as const

/** Every one of them, bottom to top, for a host that orders its map's layers. Not all are drawn at once. */
export const MESH_LAYER_IDS: readonly string[] = Object.values(MESH_LAYER)
