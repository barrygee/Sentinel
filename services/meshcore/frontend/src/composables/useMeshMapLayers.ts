import type { Map } from 'maplibre-gl'
import { onScopeDispose, ref, watch, type Ref } from 'vue'
import { centreOnPlace, framePlaces, type MapEdges } from '../map/mapFraming'
import { MeshLinksLayer } from '../map/MeshLinksLayer'
import { MeshLivePacketsLayer } from '../map/MeshLivePacketsLayer'
import { MeshNodesLayer, type MeshLabelFonts } from '../map/MeshNodesLayer'
import { DEFAULT_MESH_LABEL_FIELDS, type MeshLabelFields } from '../map/meshLabel'
import { MESH_PALETTES, type MeshGround } from '../map/meshPalette'
import { routePlaces } from '../map/meshPositions'
import { putMeshImages } from '../map/meshSymbolImages'
import { useMeshLogStore } from '../stores/meshLogStore'
import { MESH_ACTIVE_WINDOW_MS, useMeshStore, type MeshMapRequest } from '../stores/meshStore'

/** Room left around a route, for the symbols at its ends. */
const FRAME_MARGIN_PX = 48

/** What the mesh's map layers need from their host. */
export interface MeshMapLayersOptions {
  /** Whether the mesh is on show. */
  visible: Ref<boolean>
  /** The basemap on screen. A change is drawn on the style load it comes with. */
  ground: Ref<MeshGround>
  /** The fonts for the nodes' names, if the basemap style serves others. */
  labelFonts?: MeshLabelFonts
  /** What the nodes' labels show: by default their symbol and name. */
  labelFields?: Ref<Readonly<MeshLabelFields>>
  /** What covers each edge of the map (px), so a replayed route is framed clear of it. */
  coveredEdges?: () => MapEdges
}

const MS_PER_MINUTE = 60_000

const NOTHING_COVERED: MapEdges = { top: 0, right: 0, bottom: 0, left: 0 }

/**
 * Draw the mesh store on a host's map: links, then nodes, then live packets on
 * top. Live packets follow the log's filters and pause. The host calls
 * `onStyleLoaded` after every style load, the first included, since a new style
 * drops the layers.
 */
export function useMeshMapLayers({
  visible,
  ground,
  labelFonts = { latin: 'Noto Sans Regular', other: 'Noto Sans Regular' },
  labelFields = ref(DEFAULT_MESH_LABEL_FIELDS),
  coveredEdges = () => NOTHING_COVERED,
}: MeshMapLayersOptions): {
  onStyleLoaded: (map: Map) => void
  /** Let go of the map. Call it before the map is removed. */
  detach: () => void
} {
  const store = useMeshStore()
  const log = useMeshLogStore()
  let layers: {
    map: Map
    links: MeshLinksLayer
    nodes: MeshNodesLayer
    packets: MeshLivePacketsLayer
  } | null = null

  function drawNodes(): void {
    layers?.nodes.setNodes(store.nodes.values(), store.now - MESH_ACTIVE_WINDOW_MS, store.now)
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
      map,
      links: new MeshLinksLayer(map),
      nodes: new MeshNodesLayer(map, labelFonts),
      packets: new MeshLivePacketsLayer(map),
    }
    drawAll()
  }

  /** Draw every layer afresh, in order: adding some again would put them over the rest. */
  function drawAll(): void {
    if (!layers) return
    const palette = MESH_PALETTES[ground.value]
    putMeshImages(layers.map, palette)
    layers.nodes.setLabelFields(labelFields.value)
    layers.links.draw(palette)
    layers.nodes.draw(palette)
    layers.packets.draw(palette)
    applyVisibility()
    drawLinks()
    drawNodes()
  }

  function framePadding(): MapEdges {
    const { top, right, bottom, left } = coveredEdges()
    return {
      top: top + FRAME_MARGIN_PX,
      right: right + FRAME_MARGIN_PX,
      bottom: bottom + FRAME_MARGIN_PX,
      left: left + FRAME_MARGIN_PX,
    }
  }

  function showOnMap(request: MeshMapRequest): void {
    if (!layers) return
    if (request.kind === 'locate') {
      centreOnPlace(layers.map, request.position, framePadding())
      return
    }
    const places = routePlaces(request.packet.hearings)
    if (places.length === 0) return
    // `layers` is read again once the map has moved: it may have gone meanwhile.
    framePlaces(layers.map, places, framePadding(), () => layers?.packets.replay(request.packet))
  }

  function detach(): void {
    layers?.packets.stop()
    layers?.nodes.detach()
    layers = null
  }

  // By the minute too, since what is faded and how long ago a node was heard change by themselves.
  watch([() => store.nodes, () => Math.floor(store.now / MS_PER_MINUTE)], drawNodes)
  watch(labelFields, drawAll)
  // Links need their nodes' places, which may arrive after them.
  watch([() => store.links, () => store.nodes], drawLinks)
  watch([visible, () => store.linksShown], applyVisibility)
  const stopListening = store.onLivePacket((packet) => {
    if (log.isPaused || !log.accepts(packet)) return
    layers?.packets.play(packet, store.uncertainHopsShown)
  })
  const stopShowing = store.onMapRequest(showOnMap)
  onScopeDispose(() => {
    stopListening()
    stopShowing()
    detach()
  })

  return { onStyleLoaded, detach }
}
