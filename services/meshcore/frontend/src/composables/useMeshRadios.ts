import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshRadios } from '../api/meshTypes'

/**
 * The radios that have been connected, re-read every `pollMs` while `active` is true so that
 * connecting or losing one shows. A failed read keeps what is known.
 */
export function useMeshRadios(
  api: Pick<MeshApi, 'listRadios'>,
  active: Ref<boolean>,
  pollMs: number,
): {
  known: Ref<MeshRadios | null>
  hasFailed: Ref<boolean>
  read: () => Promise<void>
} {
  const known = ref<MeshRadios | null>(null)
  const hasFailed = ref(false)
  let pollTimer: ReturnType<typeof setInterval> | undefined
  let latestRead = 0

  async function read(): Promise<void> {
    latestRead += 1
    const thisRead = latestRead
    try {
      const answer = await api.listRadios()
      // One from before a change would put the old location back.
      if (thisRead === latestRead) known.value = answer
      hasFailed.value = false
    } catch {
      hasFailed.value = true
    }
  }

  watch(
    active,
    (isActive) => {
      clearInterval(pollTimer)
      if (!isActive) return
      void read()
      pollTimer = setInterval(() => void read(), pollMs)
    },
    { immediate: true },
  )
  onScopeDispose(() => clearInterval(pollTimer))

  return { known, hasFailed, read }
}
