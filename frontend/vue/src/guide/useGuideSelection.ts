import { computed, type ComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GUIDE_BASE_PATH, guideParamOf } from '@/router/docsRoute'
import { getAppMode } from '@/shell/appMode'
import { isGuideKey, type GuideKey } from './guides'

/**
 * Which guide's tab is showing, kept in the URL (`/getting-started/<guide>`) so a link or
 * a reload opens the same tab.
 *
 * Plain `/getting-started/`, or a guide that doesn't exist,
 * shows the guide for the mode this deployment runs in: SDR Manager only on an
 * SDR Manager-only machine, otherwise the full Sentinel one.
 */
export function useGuideSelection(): {
  selectedGuide: ComputedRef<GuideKey>
  selectGuide: (guide: GuideKey) => void
} {
  const route = useRoute()
  const router = useRouter()

  const modeGuide: GuideKey =
    getAppMode().mode === 'sdr-manager-local-only' ? 'sdr-manager-only' : 'full-sentinel'

  const selectedGuide = computed<GuideKey>(() => {
    const requested = guideParamOf(route)
    return isGuideKey(requested) ? requested : modeGuide
  })

  /** Show another guide. Replaces the entry, so switching tabs doesn't fill Back. */
  function selectGuide(guide: GuideKey): void {
    if (guide !== selectedGuide.value) void router.replace(`${GUIDE_BASE_PATH}/${guide}`)
  }

  return { selectedGuide, selectGuide }
}
