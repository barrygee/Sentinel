import type { MeshNode, MeshPacket, MeshRouteStop } from '../api/meshTypes'
import { meshPacketKind, type MeshPacketKind } from '../map/meshSymbols'

/** Which packets the operator wants to see. A packet must meet every filter that is set. */
export interface MeshPacketCriteria {
  /** The node it came from. */
  sender: MeshNode | null
  /** A repeater on its path. */
  via: MeshNode | null
  /** The node it is for, or one that heard it. */
  receiver: MeshNode | null
  /** Any of these kinds; none means every kind. */
  kinds: readonly MeshPacketKind[]
}

/**
 * Whether a stop may be `node`: the one chosen, or among those that fit. A
 * filter should never hide a packet that may well be the one wanted.
 */
function couldBe(stop: MeshRouteStop, node: MeshNode): boolean {
  return (
    stop.publicKey === node.publicKey ||
    stop.candidates.some((candidate) => candidate.publicKey === node.publicKey)
  )
}

/**
 * Whether one hearing of a packet meets `criteria`, by the rules
 * `GET <base>/packets` uses (`packet_log.py`), so a packet that arrives live is
 * kept exactly when reading the log again would find it.
 */
export function packetMeets(packet: MeshPacket, criteria: MeshPacketCriteria): boolean {
  const { sender, via, receiver, kinds } = criteria
  const { observer, route } = packet.hearing
  if (kinds.length > 0 && !kinds.includes(meshPacketKind(packet.type))) return false
  if (sender) {
    // A channel message only claims a name, which its sender's node may share.
    const isNamed = packet.sender?.namedAs === sender.name
    if (!packet.sender || !(isNamed || couldBe(packet.sender, sender))) return false
  }
  if (via && !route.stops.some((stop) => stop.kind === 'hop' && couldBe(stop, via))) return false
  if (receiver && observer.publicKey !== receiver.publicKey) {
    return packet.destination !== null && couldBe(packet.destination, receiver)
  }
  return true
}
