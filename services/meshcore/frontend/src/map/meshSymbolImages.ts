import type { Map } from 'maplibre-gl'
import {
  MESH_NODE_SYMBOLS,
  MESH_PACKET_SYMBOLS,
  MESH_SHAPE_SIZE,
  type MeshPacketKind,
} from './meshSymbols'
import type { MeshPalette } from './meshPalette'
import type { MeshNodeRole } from '../api/meshTypes'

/** Drawn at twice its size on the map, so it stays sharp on a high-density screen. */
const PIXEL_RATIO = 2
const NODE_SIZE_PX = 16
const PACKET_SIZE_PX = 14
const OUTLINE_WIDTH_PX = 1.5

/** The map image a node of `role` is drawn with. */
export function nodeImageId(role: MeshNodeRole): string {
  return `mesh-node-${role}`
}

/** The map image a packet of `kind` is drawn with. */
export function packetImageId(kind: MeshPacketKind): string {
  return `mesh-packet-${kind}`
}

function drawSymbol(path: string, sizePx: number, fill: string, outline: string): ImageData | null {
  const marginPx = OUTLINE_WIDTH_PX
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.ceil((sizePx + 2 * marginPx) * PIXEL_RATIO)
  const context = canvas.getContext('2d')
  if (!context) return null
  const scale = (sizePx * PIXEL_RATIO) / MESH_SHAPE_SIZE
  context.translate(marginPx * PIXEL_RATIO, marginPx * PIXEL_RATIO)
  context.scale(scale, scale)
  const shape = new Path2D(path)
  context.lineJoin = 'round'
  context.strokeStyle = outline
  // Half of the stroke is under the fill.
  context.lineWidth = (2 * OUTLINE_WIDTH_PX * PIXEL_RATIO) / scale
  context.stroke(shape)
  context.fillStyle = fill
  context.fill(shape)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function putImage(map: Map, imageId: string, image: ImageData | null): void {
  if (map.hasImage(imageId)) map.removeImage(imageId)
  if (image) map.addImage(imageId, image, { pixelRatio: PIXEL_RATIO })
}

/** Give the map every node and packet image in `palette`, in place of any it has. */
export function putMeshImages(map: Map, palette: MeshPalette): void {
  for (const [role, { path }] of Object.entries(MESH_NODE_SYMBOLS)) {
    const image = drawSymbol(path, NODE_SIZE_PX, palette.node, palette.outline)
    putImage(map, nodeImageId(role as MeshNodeRole), image)
  }
  for (const [kind, { path }] of Object.entries(MESH_PACKET_SYMBOLS)) {
    const fill = palette.packets[kind as MeshPacketKind]
    const image = drawSymbol(path, PACKET_SIZE_PX, fill, palette.outline)
    putImage(map, packetImageId(kind as MeshPacketKind), image)
  }
}
