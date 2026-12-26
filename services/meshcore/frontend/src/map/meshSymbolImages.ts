import type { Map, StyleImageMetadata } from 'maplibre-gl'
import {
  MESH_NODE_SYMBOLS,
  MESH_PACKET_SYMBOLS,
  MESH_SHAPE_SIZE,
  type MeshPacketKind,
} from './meshSymbols'
import { MESH_LABEL } from './meshLabel'
import type { MeshPalette } from './meshPalette'
import type { MeshNodeRole } from '../api/meshTypes'

/** Drawn at twice its size on the map, so it stays sharp on a high-density screen. */
const PIXEL_RATIO = 2
const NODE_SIZE_PX = 16
const PACKET_SIZE_PX = 14
const OUTLINE_WIDTH_PX = 1.5

/** The width of the part of a label's image that is stretched to its text's width. */
const LABEL_STRETCH_PX = 2

/** The map image a node of `role` is drawn with. */
export function nodeImageId(role: MeshNodeRole): string {
  return `mesh-node-${role}`
}

/** The map image behind a node's name: MapLibre stretches it to the name's width. */
export const LABEL_IMAGE_ID = 'mesh-label'
/** The same for a label without a symbol, and so without its well. */
export const BARE_LABEL_IMAGE_ID = 'mesh-bare-label'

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

/** The pill, `widthPx` wide, with a square well for the node's symbol if it has one. */
function drawLabel(widthPx: number, hasWell: boolean): ImageData | null {
  const canvas = document.createElement('canvas')
  canvas.width = widthPx * PIXEL_RATIO
  canvas.height = MESH_LABEL.heightPx * PIXEL_RATIO
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = MESH_LABEL.background
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (hasWell) {
    context.fillStyle = MESH_LABEL.wellBackground
    context.fillRect(0, 0, canvas.height, canvas.height)
  }
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function putImage(
  map: Map,
  imageId: string,
  image: ImageData | null,
  stretch: Partial<StyleImageMetadata> = {},
): void {
  if (map.hasImage(imageId)) map.removeImage(imageId)
  if (image) map.addImage(imageId, image, { pixelRatio: PIXEL_RATIO, ...stretch })
}

function putLabelImage(map: Map, imageId: string, textStartPx: number, hasWell: boolean): void {
  const textEndPx = textStartPx + LABEL_STRETCH_PX
  const textStart = textStartPx * PIXEL_RATIO
  const textEnd = textEndPx * PIXEL_RATIO
  const lineHeightPx = MESH_LABEL.fontSizePx * MESH_LABEL.lineHeightEm
  const lineTopPx = (MESH_LABEL.heightPx - lineHeightPx) / 2 + MESH_LABEL.nameDropPx
  putImage(map, imageId, drawLabel(textEndPx + MESH_LABEL.endPaddingPx, hasWell), {
    stretchX: [[textStart, textEnd]],
    content: [
      textStart,
      lineTopPx * PIXEL_RATIO,
      textEnd,
      (lineTopPx + lineHeightPx) * PIXEL_RATIO,
    ],
  })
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
  putLabelImage(map, LABEL_IMAGE_ID, MESH_LABEL.heightPx + MESH_LABEL.namePaddingPx, true)
  putLabelImage(map, BARE_LABEL_IMAGE_ID, MESH_LABEL.startPaddingPx, false)
}
