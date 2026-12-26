import { onScopeDispose, watch, type Ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { openMeshLiveStream, type MeshLiveStream } from '../api/meshLiveStream'
import type { MeshNode } from '../api/meshTypes'
import { MESH_ACTIVE_WINDOW_MS, MESH_RATE_WINDOW_MS, useMeshStore } from '../stores/meshStore'

/** How often the nodes and links are read again: links change without a live event. */
export const MESH_REFRESH_MS = 60_000
/** How often the time-based counts move on. */
export const MESH_TICK_MS = 5_000
/** The most packets the API lists at once. */
const MAX_LISTED_PACKETS = 500

/**
 * Keep the mesh store live from one host's API while `active` is true.
 *
 * The live stream replays nothing, so the nodes, links and recent packets are
 * read on every connection, the first included. A failed read keeps what is
 * known: the next connection or refresh tries again.
 */
export function useMeshFeed(api: MeshApi, active: Ref<boolean>): void {
  const store = useMeshStore()
  let stream: MeshLiveStream | null = null
  let refreshTimer: ReturnType<typeof setInterval> | undefined
  let tickTimer: ReturnType<typeof setInterval> | undefined
  // Nodes announced while a list is on its way, which the list may be too old to hold.
  const announcedDuringRead = new Set<MeshNode[]>()

  async function readNodes(readFor: MeshLiveStream | null): Promise<void> {
    const announced: MeshNode[] = []
    announcedDuringRead.add(announced)
    try {
      const listed = await api.listNodes()
      if (stream !== readFor) return
      store.setNodes(listed)
      announced.forEach(store.putNode)
    } catch {
      /* offline or transient: keep the nodes known */
    } finally {
      announcedDuringRead.delete(announced)
    }
  }

  async function readLinks(readFor: MeshLiveStream | null): Promise<void> {
    try {
      const listed = await api.listLinks({ since: store.shownSince(MESH_ACTIVE_WINDOW_MS) })
      if (stream === readFor) store.setLinks(listed)
    } catch {
      /* offline or transient: keep the links known */
    }
  }

  async function readRecentPackets(readFor: MeshLiveStream | null): Promise<void> {
    try {
      const page = await api.listPackets({
        since: Date.now() - MESH_RATE_WINDOW_MS,
        limit: MAX_LISTED_PACKETS,
      })
      if (stream === readFor) store.setRecentPackets(page)
    } catch {
      /* offline or transient: the rate waits for the next connection */
    }
  }

  function refresh(): void {
    void readNodes(stream)
    void readLinks(stream)
  }

  function start(): void {
    stream = openMeshLiveStream(api.baseUrl, {
      onPacket: store.receivePacket,
      onNode: (node) => {
        store.putNode(node)
        for (const announced of announcedDuringRead) announced.push(node)
      },
      onConnected: () => {
        refresh()
        void readRecentPackets(stream)
      },
      onStateChange: (state) => {
        store.streamState = state
      },
    })
    refreshTimer = setInterval(refresh, MESH_REFRESH_MS)
    tickTimer = setInterval(store.tick, MESH_TICK_MS)
  }

  function stop(): void {
    stream?.close()
    stream = null
    clearInterval(refreshTimer)
    clearInterval(tickTimer)
    store.streamState = null
  }

  watch(
    active,
    (isActive) => {
      stop()
      if (isActive) start()
    },
    { immediate: true },
  )
  watch(
    () => store.retainedShown,
    () => {
      if (stream) void readLinks(stream)
    },
  )
  onScopeDispose(stop)
}
