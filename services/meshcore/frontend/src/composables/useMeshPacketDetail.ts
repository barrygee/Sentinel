import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshPacket, MeshPacketDetail } from '../api/meshTypes'

/** A flooded packet's hearings arrive in a burst: read them once it has passed. */
export const MESH_DETAIL_SETTLE_MS = 500

/**
 * Everything known about `packet`, read when it is chosen and again when more
 * observers have heard it. `failed` is only set while there is nothing to show.
 */
export function useMeshPacketDetail(
  api: Pick<MeshApi, 'getPacket'>,
  packet: Ref<MeshPacket | null>,
): { detail: Ref<MeshPacketDetail | null>; failed: Ref<boolean> } {
  const detail = shallowRef<MeshPacketDetail | null>(null)
  const failed = ref(false)
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  async function read(hash: string): Promise<void> {
    try {
      const answer = await api.getPacket(hash)
      if (packet.value?.hash === hash) detail.value = answer
    } catch {
      if (packet.value?.hash === hash) failed.value = detail.value === null
    }
  }

  watch(
    [() => packet.value?.hash, () => packet.value?.observationCount],
    ([hash], [previousHash]) => {
      clearTimeout(settleTimer)
      if (hash !== previousHash) {
        detail.value = null
        failed.value = false
        if (hash !== undefined) void read(hash)
      } else if (hash !== undefined) {
        settleTimer = setTimeout(() => void read(hash), MESH_DETAIL_SETTLE_MS)
      }
    },
    { immediate: true },
  )
  onScopeDispose(() => clearTimeout(settleTimer))

  return { detail, failed }
}
