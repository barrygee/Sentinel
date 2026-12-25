import type { LayerSpecification, Map, MapLayerMouseEvent } from 'maplibre-gl'
import type { MeshNode } from '../api/meshTypes'
import type { MeshPalette } from './meshPalette'
import { MESH_LAYER } from './meshLayerIds'
import { MeshMapLayer } from './meshMapLayer'
import { nodePosition } from './meshPositions'
import { nodeImageId } from './meshSymbolImages'

/** The zoom from which every node is named; further out only the one under the pointer is. */
const NAMES_MIN_ZOOM = 9
const INACTIVE_OPACITY = 0.45
/** Enough of a key to tell nodes apart, for one that gives no name. */
const SHORT_KEY_DIGITS = 8

/** Emoji and the characters that join them. */
const EMOJI =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{FE0F}\u{200D}]/gu

/** A node's name as the map can write it: map text has one colour, so emoji would be solid blocks. */
function mapName({ name, publicKey }: MeshNode): string {
  const written = (name ?? '').replace(EMOJI, '').replace(/\s+/g, ' ').trim()
  return written || publicKey.slice(0, SHORT_KEY_DIGITS)
}

/** Every node with a known position, by role, faded when not heard from lately. */
export class MeshNodesLayer extends MeshMapLayer {
  // The names have a source of their own: a tile waits for its labels' glyphs, and the symbols shouldn't.
  protected readonly sourceIds = [MESH_LAYER.nodes, MESH_LAYER.nodeNames]

  /** @param labelFont a font the host's basemap style serves glyphs for */
  constructor(
    map: Map,
    private readonly labelFont: string,
  ) {
    super(map)
    map.on('mousemove', MESH_LAYER.nodes, this.onHover)
    map.on('mouseleave', MESH_LAYER.nodes, this.onLeave)
  }

  detach(): void {
    this.map.off('mousemove', MESH_LAYER.nodes, this.onHover)
    this.map.off('mouseleave', MESH_LAYER.nodes, this.onLeave)
  }

  /** Draw `nodes`; one last active before `activeSince` (Unix ms) is faded. */
  setNodes(nodes: Iterable<MeshNode>, activeSince: number): void {
    const features: GeoJSON.Feature[] = []
    for (const node of nodes) {
      const position = nodePosition(node)
      if (!position) continue
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: position },
        properties: {
          publicKey: node.publicKey,
          name: mapName(node),
          image: nodeImageId(node.role),
          opacity: node.lastActiveAt >= activeSince ? 1 : INACTIVE_OPACITY,
          // Repeaters carry the mesh, so they stay on top where symbols overlap.
          order: node.role === 'repeater' ? 1 : 0,
        },
      })
    }
    this.setFeatures(MESH_LAYER.nodes, features)
    this.setFeatures(MESH_LAYER.nodeNames, features)
  }

  protected buildLayers(palette: MeshPalette): LayerSpecification[] {
    const nameLayout = {
      'text-field': ['get', 'name'],
      'text-font': [this.labelFont],
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 0.9],
      'text-max-width': 12,
    }
    const namePaint = {
      'text-color': palette.node,
      'text-halo-color': palette.outline,
      'text-halo-width': 1.5,
    }
    return [
      {
        id: MESH_LAYER.nodes,
        type: 'symbol',
        source: MESH_LAYER.nodes,
        layout: {
          'icon-image': ['get', 'image'],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'symbol-sort-key': ['get', 'order'],
        },
        paint: { 'icon-opacity': ['get', 'opacity'] },
      },
      {
        id: MESH_LAYER.nodeNames,
        type: 'symbol',
        source: MESH_LAYER.nodeNames,
        minzoom: NAMES_MIN_ZOOM,
        layout: { ...nameLayout, 'symbol-sort-key': ['-', ['get', 'order']] },
        paint: { ...namePaint, 'text-opacity': ['get', 'opacity'] },
      },
      {
        id: MESH_LAYER.hoveredNodeName,
        type: 'symbol',
        source: MESH_LAYER.nodeNames,
        filter: this.hoveredFilter(this.hoveredKey),
        layout: { ...nameLayout, 'text-allow-overlap': true },
        paint: namePaint,
      },
    ] as LayerSpecification[]
  }

  private hoveredFilter(publicKey: string | null): ['==', ['get', string], string] {
    return ['==', ['get', 'publicKey'], publicKey ?? '']
  }

  private hoveredKey: string | null = null

  private nameHovered(publicKey: string | null): void {
    if (publicKey === this.hoveredKey) return
    this.hoveredKey = publicKey
    if (this.map.getLayer(MESH_LAYER.hoveredNodeName)) {
      this.map.setFilter(MESH_LAYER.hoveredNodeName, this.hoveredFilter(publicKey))
    }
  }

  private readonly onHover = (event: MapLayerMouseEvent): void => {
    this.nameHovered((event.features?.[0]?.properties.publicKey as string | undefined) ?? null)
  }

  private readonly onLeave = (): void => this.nameHovered(null)
}
