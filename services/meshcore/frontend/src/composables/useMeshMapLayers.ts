import type { Map } from 'maplibre-gl'
import { onScopeDispose, watch, type Ref } from 'vue'
import { MeshLinksLayer } from '../map/MeshLinksLayer'
import { MeshLivePacketsLayer } from '../map/MeshLivePacketsLayer'
import { MeshNodesLayer } from '../map/MeshNodesLayer'
import { MESH_PALETTES, type MeshGround } from '../map/meshPalette'
import { putMeshImages } from '../map/meshSymbolImages'
import { MESH_ACTIVE_WINDOW_MS, useMeshStore } from '../stores/meshStore'

/** What the mesh's map layers need from their host. */
export interface MeshMapLayersOptions {
  /** Whether the mesh is on show. */
  visible: Ref<boolean>
  /** The basemap on screen. A change is drawn on the style load it comes with. */
  ground: Ref<MeshGround>
  /** A font the basemap style serves glyphs for. */
  labelFont?: string
}

/**
 * Draw the mesh store on a host's map: links, then nodes, then live packets on
 * top. The host calls `onStyleLoaded` after every style load, the first
 * included, since a new style drops the layers.
 */
export function useMeshMapLayers({
  visible,
  ground,
  labelFont = 'Noto Sans Regular',
}: MeshMapLayersOptions): {
  onStyleLoaded: (map: Map) => void
  /** Let go of the map. Call it before the map is removed. */
  detach: () => void
} {
  const store = useMeshStore()
  let layers: {
    links: MeshLinksLayer
    nodes: MeshNodesLayer
    packets: MeshLivePacketsLayer
  } | null = null

  function drawNodes(): void {
    layers?.nodes.setNodes(store.nodes.values(), store.now - MESH_ACTIVE_WINDOW_MS)
  }

  function drawLinks(): void {
    layers?.links.setLinks(store.links, store.nodes)
  }

  function applyVisibility(): void {
    layers?.links.setVisible(visible.value && store.linksShown)
    layers?.nodes.setVisible(visible.value)
    layers?.packets.setVisible(visible.value)
  }

  function onStyleLoaded(map: Map): void {
    layers ??= {
      links: new MeshLinksLayer(map),
      nodes: new MeshNodesLayer(map, labelFont),
      packets: new MeshLivePacketsLayer(map),
    }
    const palette = MESH_PALETTES[ground.value]
    putMeshImages(map, palette)
    layers.links.draw(palette)
    layers.nodes.draw(palette)
    layers.packets.draw(palette)
    applyVisibility()
    drawLinks()
    drawNodes()
  }

  function detach(): void {
    layers?.packets.stop()
    layers?.nodes.detach()
    layers = null
  }

  watch(() => store.nodes, drawNodes)
  // Links need their nodes' places, which may arrive after them.
  watch([() => store.links, () => store.nodes], drawLinks)
  watch([visible, () => store.linksShown], applyVisibility)
  const stopListening = store.onLivePacket((packet) =>
    layers?.packets.play(packet, store.uncertainHopsShown),
  )
  onScopeDispose(() => {
    stopListening()
    detach()
  })

  return { onStyleLoaded, detach }
}
