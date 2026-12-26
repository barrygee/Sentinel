import type { MeshPacket, MeshRouteStop } from '../api/meshTypes'
import { MESH_PACKET_TYPE_LABELS } from '../map/meshSymbols'
import { stopLabel } from './packetText'

/**
 * The packets that show `text` somewhere: in what they are, what they say, their channel, or a
 * node they came from, went through, were for or were heard by. All of them when `text` is blank.
 */
export function searchPackets(packets: readonly MeshPacket[], text: string): readonly MeshPacket[] {
  const wanted = text.trim().toLowerCase()
  if (wanted === '') return packets
  return packets.filter((packet) =>
    searchableTexts(packet).some((shown) => shown?.toLowerCase().includes(wanted)),
  )
}

function searchableTexts(packet: MeshPacket): (string | null | undefined)[] {
  const { route, observer } = packet.hearing
  const stops: (MeshRouteStop | null)[] = [packet.sender, packet.destination, ...route.stops]
  return [
    MESH_PACKET_TYPE_LABELS[packet.type],
    packet.channelName,
    packet.message?.senderName,
    packet.message?.text,
    stopLabel(observer),
    ...stops.map((stop) => stop && stopLabel(stop)),
  ]
}
