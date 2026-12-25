import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { MeshLink, MeshNode } from '../api/meshTypes'
import type { MeshPalette } from './meshPalette'
import { MESH_LAYER } from './meshLayerIds'
import { MeshMapLayer } from './meshMapLayer'
import { nodePosition } from './meshPositions'

/** Packets over a link at which it is drawn at its heaviest. */
const BUSY_PACKET_COUNT = 1_000

/**
 * The links packets certainly passed over: the busier, the thicker and
 * stronger. Both directions between two nodes are drawn as one line.
 */
export class MeshLinksLayer extends MeshMapLayer {
  protected readonly sourceIds = [MESH_LAYER.links]

  setLinks(links: readonly MeshLink[], nodes: ReadonlyMap<string, MeshNode>): void {
    const linesByPair = new Map<string, GeoJSON.Feature<GeoJSON.LineString, { packets: number }>>()
    for (const { fromPublicKey, toPublicKey, packetCount } of links) {
      const pair = [fromPublicKey, toPublicKey].sort().join()
      const drawn = linesByPair.get(pair)
      if (drawn) {
        drawn.properties.packets += packetCount
        continue
      }
      const from = nodePosition(nodes.get(fromPublicKey))
      const to = nodePosition(nodes.get(toPublicKey))
      if (!from || !to) continue
      linesByPair.set(pair, {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [from, to] },
        properties: { packets: packetCount },
      })
    }
    this.setFeatures(MESH_LAYER.links, [...linesByPair.values()])
  }

  protected buildLayers(palette: MeshPalette): LayerSpecification[] {
    // Traffic is spread over orders of magnitude, so its logarithm sets the weight.
    const busyness: ExpressionSpecification = ['log10', ['max', 1, ['get', 'packets']]]
    const busiest = Math.log10(BUSY_PACKET_COUNT)
    return [
      {
        id: MESH_LAYER.links,
        type: 'line',
        source: MESH_LAYER.links,
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': palette.link,
          'line-width': ['interpolate', ['linear'], busyness, 0, 1, busiest, 5],
          'line-opacity': ['interpolate', ['linear'], busyness, 0, 0.3, busiest, 0.75],
        },
      },
    ]
  }
}
