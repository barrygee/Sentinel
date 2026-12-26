import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type {
  MeshLink,
  MeshNode,
  MeshPacket,
  MeshPacketDetail,
  MeshPacketPage,
} from '../api/meshTypes'
import type { MeshStreamState } from '../api/meshLiveStream'
import type { MeshPosition } from '../map/meshPositions'

/** A node counts as active when it advertised, or certainly handled a packet, this recently. */
export const MESH_ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000
/** Packets per minute is an average over this long, so a single burst doesn't swing it. */
export const MESH_RATE_WINDOW_MS = 5 * 60 * 1000
const MS_PER_MINUTE = 60_000

type PacketListener = (packet: MeshPacket) => void

/** Something the operator asked, from outside the map, to be shown on it. */
export type MeshMapRequest =
  | { kind: 'replay'; packet: MeshPacketDetail }
  | { kind: 'locate'; position: MeshPosition }

type MapRequestListener = (request: MeshMapRequest) => void

/**
 * The MeshCore live map's state: what is known of the mesh, and what the
 * operator chose to see. `useMeshFeed` fills it; the map layers, the legend
 * and the legend pane read it.
 */
export const useMeshStore = defineStore('mesh', () => {
  /** Every known node by public key. Replaced, never mutated, so watchers see each change. */
  const nodes = shallowRef<ReadonlyMap<string, MeshNode>>(new Map())
  const links = shallowRef<readonly MeshLink[]>([])
  /** The live stream's state, or null while nothing is listening. */
  const streamState = ref<MeshStreamState | null>(null)
  /** The time the time-based counts are worked out for; {@link tick} moves it on. */
  const now = ref(Date.now())

  /** Whether traffic from before this page was opened is shown too. It is recorded either way. */
  const retainedShown = ref(true)
  const openedAt = Date.now()

  /** The time from which to show traffic, for something that looks back over `windowMs`. */
  function shownSince(windowMs: number, until: number = Date.now()): number {
    const windowStart = until - windowMs
    return retainedShown.value ? windowStart : Math.max(windowStart, openedAt)
  }

  /** Whether the links between nodes are drawn. */
  const linksShown = ref(true)
  /** Whether hops that are only a best guess, or still to come, are drawn. */
  const uncertainHopsShown = ref(true)

  /** When each recent packet was last heard, by hash: one packet counts once however many hear it. */
  const recentPackets = shallowRef<ReadonlyMap<string, number>>(new Map())
  /** The time from which `recentPackets` is complete, or null before the first read. */
  const packetsCompleteSince = ref<number | null>(null)

  const packetListeners = new Set<PacketListener>()
  const mapRequestListeners = new Set<MapRequestListener>()

  const nodeCount = computed(() => nodes.value.size)
  const activeNodeCount = computed(() => {
    const activeSince = now.value - MESH_ACTIVE_WINDOW_MS
    let count = 0
    for (const node of nodes.value.values()) if (node.lastActiveAt >= activeSince) count += 1
    return count
  })
  /** Distinct packets heard per minute, or null before the first read. */
  const packetsPerMinute = computed(() => {
    if (packetsCompleteSince.value === null) return null
    const windowStart = Math.max(now.value - MESH_RATE_WINDOW_MS, packetsCompleteSince.value)
    let count = 0
    for (const heardAt of recentPackets.value.values()) if (heardAt >= windowStart) count += 1
    // At least a minute, or a feed a few seconds old would claim a huge rate.
    return count / Math.max(1, (now.value - windowStart) / MS_PER_MINUTE)
  })

  /** Move the time-based counts on, and forget packets that have left the rate window. */
  function tick(): void {
    now.value = Date.now()
    const windowStart = now.value - MESH_RATE_WINDOW_MS
    const kept = [...recentPackets.value].filter(([, heardAt]) => heardAt >= windowStart)
    if (kept.length < recentPackets.value.size) recentPackets.value = new Map(kept)
  }

  function setNodes(listed: readonly MeshNode[]): void {
    nodes.value = new Map(listed.map((node) => [node.publicKey, node]))
  }

  /** Add or update one node, without losing activity a live event doesn't know about. */
  function putNode(node: MeshNode): void {
    const known = nodes.value.get(node.publicKey)
    const lastActiveAt = Math.max(node.lastActiveAt, known?.lastActiveAt ?? 0)
    nodes.value = new Map(nodes.value).set(node.publicKey, { ...node, lastActiveAt })
  }

  function setLinks(listed: readonly MeshLink[]): void {
    links.value = listed
  }

  function countPackets(packets: readonly MeshPacket[]): void {
    const counted = new Map(recentPackets.value)
    for (const { hash, hearing } of packets) {
      counted.set(hash, Math.max(hearing.receivedAt, counted.get(hash) ?? 0))
    }
    recentPackets.value = counted
  }

  /** Take in the packets of the last {@link MESH_RATE_WINDOW_MS}, read on connecting. */
  function setRecentPackets({ packets, hasMore }: MeshPacketPage): void {
    now.value = Date.now()
    countPackets(packets)
    // On a mesh too busy to list the whole window, only the time listed is complete.
    packetsCompleteSince.value = hasMore
      ? Math.min(now.value, ...packets.map((packet) => packet.lastHeardAt))
      : now.value - MESH_RATE_WINDOW_MS
  }

  /** Mark the nodes a packet certainly passed as active, as the API does. */
  function noteActivity({ hearing }: MeshPacket): void {
    if (hearing.route.meaning !== 'travelled') return
    let updated: Map<string, MeshNode> | null = null
    for (const stop of hearing.route.stops) {
      if (stop.publicKey === null || stop.ambiguous) continue
      const node = nodes.value.get(stop.publicKey)
      if (!node || node.lastActiveAt >= hearing.receivedAt) continue
      updated ??= new Map(nodes.value)
      updated.set(node.publicKey, { ...node, lastActiveAt: hearing.receivedAt })
    }
    if (updated) nodes.value = updated
  }

  /** Take in one live hearing and pass it on to the {@link onLivePacket} listeners. */
  function receivePacket(packet: MeshPacket): void {
    countPackets([packet])
    noteActivity(packet)
    for (const listener of packetListeners) listener(packet)
  }

  /**
   * Hear every live packet, one call each. A watcher wouldn't do: packets that
   * arrive in the same tick would reach it as one change.
   */
  function onLivePacket(listener: PacketListener): () => void {
    packetListeners.add(listener)
    return () => packetListeners.delete(listener)
  }

  /** Ask the map to show something. */
  function requestOnMap(request: MeshMapRequest): void {
    for (const listener of mapRequestListeners) listener(request)
  }

  /** Hear each {@link requestOnMap}: the map layers do, and a host may need to uncover its map. */
  function onMapRequest(listener: MapRequestListener): () => void {
    mapRequestListeners.add(listener)
    return () => mapRequestListeners.delete(listener)
  }

  return {
    nodes,
    links,
    streamState,
    now,
    retainedShown,
    shownSince,
    linksShown,
    uncertainHopsShown,
    nodeCount,
    activeNodeCount,
    packetsPerMinute,
    tick,
    setNodes,
    putNode,
    setLinks,
    setRecentPackets,
    receivePacket,
    onLivePacket,
    requestOnMap,
    onMapRequest,
  }
})

export type MeshStore = ReturnType<typeof useMeshStore>
