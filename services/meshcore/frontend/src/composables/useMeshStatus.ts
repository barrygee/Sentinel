import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshStatus } from '../api/meshTypes'

/** How often the source status is re-read while it is wanted. */
export const MESH_STATUS_POLL_MS = 10_000

/**
 * The MeshCore sources' status, re-read every `pollMs` while
 * `active` is true (e.g. while the MESH layer is on show) and once more on
 * {@link refresh}. A failed read keeps the last status: the map shouldn't flash
 * the no-source card because one request failed.
 */
export function useMeshStatus(
  api: Pick<MeshApi, 'getStatus'>,
  active: Ref<boolean>,
  pollMs: number = MESH_STATUS_POLL_MS,
): {
  status: Ref<MeshStatus | null>
  refresh: () => Promise<void>
} {
  const status = ref<MeshStatus | null>(null)
  let pollTimer: ReturnType<typeof setInterval> | null = null

  async function refresh(): Promise<void> {
    try {
      status.value = await api.getStatus()
    } catch {
      /* offline or transient: keep the last status */
    }
  }

  function stopPolling(): void {
    if (pollTimer !== null) clearInterval(pollTimer)
    pollTimer = null
  }

  watch(
    active,
    (isActive) => {
      stopPolling()
      if (!isActive) return
      void refresh()
      pollTimer = setInterval(() => void refresh(), pollMs)
    },
    { immediate: true },
  )
  onScopeDispose(stopPolling)

  return { status, refresh }
}
