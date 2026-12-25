import type { MeshRouteType } from '../api/meshTypes'

/** One part of a packet as sent. */
export interface PacketBytes {
  label: string
  /** Its bytes as spaced hex pairs. */
  hex: string
}

const TRANSPORT_CODES_BYTES = 4

/** Whether a packet sent this way carries transport codes after its header. */
function hasTransportCodes(routeType: MeshRouteType): boolean {
  return routeType === 'transport_flood' || routeType === 'transport_direct'
}

/**
 * Split a packet's raw bytes into the parts of a MeshCore packet: header,
 * transport codes, path length, path and payload (as `packet/envelope.py`
 * reads them). Parts the packet doesn't have are left out.
 */
export function packetBytes(rawHex: string, routeType: MeshRouteType): PacketBytes[] {
  const bytes = rawHex.match(/../g) ?? []
  const parts: PacketBytes[] = []
  let position = 0
  function take(label: string, length: number): string[] {
    const taken = bytes.slice(position, position + length)
    position += taken.length
    if (taken.length > 0) parts.push({ label, hex: taken.join(' ') })
    return taken
  }

  take('Header', 1)
  if (hasTransportCodes(routeType)) take('Transport codes', TRANSPORT_CODES_BYTES)
  const [pathLengthHex] = take('Path length', 1)
  if (pathLengthHex !== undefined) {
    // One byte holds the hop count (low 6 bits) and the bytes per hop, less one (top 2 bits).
    const pathLength = parseInt(pathLengthHex, 16)
    take('Path', (pathLength & 0x3f) * ((pathLength >> 6) + 1))
  }
  take('Payload', bytes.length)
  return parts
}
