import { onScopeDispose, watch, type Ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'

/**
 * Keep the log store filled while `active` is true: from live packets as
 * `useMeshFeed` hears them, and from the API on every connection (the stream
 * replays nothing) and whenever the filters, the time window or the choice to show retained traffic change.
 */
export function useMeshPacketLog(
  api: Pick<MeshApi, 'listPackets'>,
  active: Ref<boolean>,
): {
  /** Read the log again, after a read that failed. */
  read: () => Promise<void>
} {
  const mesh = useMeshStore()
  const log = useMeshLogStore()
  let latestRead = 0

  async function read(): Promise<void> {
    latestRead += 1
    const thisRead = latestRead
    log.beginRead()
    try {
      const page = await api.listPackets(log.apiFilters())
      if (thisRead === latestRead) log.finishRead(page)
    } catch {
      if (thisRead === latestRead) log.failRead()
    }
  }

  watch(
    [
      active,
      () => mesh.streamState,
      () => log.nodeFilters,
      () => log.kinds,
      () => log.windowHours,
      () => mesh.retainedShown,
    ],
    ([isActive, streamState], [wasActive, previousState]) => {
      if (!isActive) {
        latestRead += 1
        return
      }
      // The first connection is about to be made: reading before it would miss
      // whatever arrives in between.
      if (streamState === null || streamState === 'connecting') return
      const isDropped = streamState === 'reconnecting' && previousState === 'live'
      if (isDropped && wasActive) return
      void read()
    },
    { immediate: true },
  )
  const stopListening = mesh.onLivePacket((packet) => {
    if (active.value) log.receive(packet)
  })
  onScopeDispose(() => {
    latestRead += 1
    stopListening()
    // Nothing would say that the map was still paused.
    log.resume()
  })

  return { read }
}
