import type { MeshNodeRole, MeshPacketType } from '../api/meshTypes'

/**
 * What the map and its legend draw nodes and packets as.
 *
 * A node's role is told by shape alone and a packet's kind by shape and
 * colour, so nothing depends on colour: some operators can't tell the colours
 * apart, and a night-vision map has only one.
 */

/** The side of the square the shapes below are drawn in. */
export const MESH_SHAPE_SIZE = 24

/** One legend entry: its wording and its shape, as SVG path data. */
export interface MeshSymbol {
  label: string
  path: string
}

const DISC = 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z'
// The inner circle runs the other way round, which leaves it a hole.
const RING = `${DISC}M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7z`
const TRIANGLE = 'M12 3L21.5 20H2.5z'
const SQUARE = 'M4.5 4.5H19.5V19.5H4.5z'
const DIAMOND = 'M12 2L22 12L12 22L2 12z'
const CROSS = 'M9 3H15V9H21V15H15V21H9V15H3V9H9z'
const INVERTED_TRIANGLE = 'M2.5 4H21.5L12 21z'
const HEXAGON = 'M7 3.5H17L22 12L17 20.5H7L2 12z'

/** How a node of each role is drawn, in the legend's order. */
export const MESH_NODE_SYMBOLS: Readonly<Record<MeshNodeRole, MeshSymbol>> = {
  repeater: { label: 'Repeater', path: TRIANGLE },
  companion: { label: 'Companion', path: DISC },
  room: { label: 'Room server', path: SQUARE },
  sensor: { label: 'Sensor', path: DIAMOND },
  none: { label: 'Role not given', path: RING },
}

/** The kinds of packet the map tells apart; several packet types share one. */
export type MeshPacketKind =
  | 'advert'
  | 'channel'
  | 'direct'
  | 'request'
  | 'delivery'
  | 'trace'
  | 'other'

/** How a packet of each kind is drawn, in the legend's order. */
export const MESH_PACKET_SYMBOLS: Readonly<Record<MeshPacketKind, MeshSymbol>> = {
  advert: { label: 'Advert', path: CROSS },
  channel: { label: 'Channel message', path: DISC },
  direct: { label: 'Direct message', path: SQUARE },
  request: { label: 'Request or reply', path: INVERTED_TRIANGLE },
  delivery: { label: 'Receipt or path', path: DIAMOND },
  trace: { label: 'Trace', path: HEXAGON },
  other: { label: 'Other', path: RING },
}

const KIND_BY_TYPE: Partial<Record<MeshPacketType, MeshPacketKind>> = {
  advert: 'advert',
  grp_txt: 'channel',
  grp_data: 'channel',
  txt_msg: 'direct',
  req: 'request',
  response: 'request',
  anon_req: 'request',
  ack: 'delivery',
  path: 'delivery',
  trace: 'trace',
}

/** The kind a packet type is drawn as. */
export function meshPacketKind(type: MeshPacketType): MeshPacketKind {
  return KIND_BY_TYPE[type] ?? 'other'
}

/** What each packet type is called in the log. */
export const MESH_PACKET_TYPE_LABELS: Readonly<Record<MeshPacketType, string>> = {
  advert: 'Advert',
  grp_txt: 'Channel message',
  grp_data: 'Channel data',
  txt_msg: 'Direct message',
  req: 'Request',
  response: 'Response',
  anon_req: 'Anonymous request',
  ack: 'Receipt',
  path: 'Returned path',
  trace: 'Trace',
  multipart: 'Multipart',
  control: 'Control',
  raw_custom: 'Custom',
  reserved_12: 'Unknown (12)',
  reserved_13: 'Unknown (13)',
  reserved_14: 'Unknown (14)',
}

/** Every packet type drawn as one of `kinds`. */
export function meshPacketTypesOf(kinds: readonly MeshPacketKind[]): MeshPacketType[] {
  const types = Object.keys(MESH_PACKET_TYPE_LABELS) as MeshPacketType[]
  return types.filter((type) => kinds.includes(meshPacketKind(type)))
}
