import { nextTick, onMounted, ref, watch, type Ref } from 'vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useWindowEvent } from '@sentinel/ui/composables/useWindowEvent'
import type { GlobeViewInsets } from '../globe/globeScene'

/** Below this share of the globe left uncovered, the panel is a full-screen drawer: ignore it. */
const MIN_UNCOVERED_SHARE = 0.4

/** The shell's chrome over the map: the left tab rail, its side panel, and the right rail. */
const LEFT_RAIL_SELECTOR = '#map-sidebar-rail'
const SIDE_PANEL_SELECTOR = '#map-sidebar'
const RIGHT_RAIL_SELECTOR = '.map-side-rail'

/**
 * How much of `element` the shell's chrome covers at each side, kept current
 * as the side panel opens and closes, the right rail folds and the window
 * resizes — so the globe can centre in what is left.
 *
 * The panel's resting place is read from its layout box (`offsetLeft` +
 * `offsetWidth`), which its slide transform doesn't move, so a reading taken
 * mid-slide still gives where it will end up; the globe animates there itself.
 */
export function useGlobeViewInsets(element: Ref<HTMLElement | null>): Ref<GlobeViewInsets> {
  const insets = ref<GlobeViewInsets>({ left: 0, right: 0 })
  const appStore = useAppStore()
  let panelOpen = document.body.hasAttribute('data-sidebar-open')

  function measure(): void {
    const host = element.value
    if (!host) return
    const box = host.getBoundingClientRect()
    if (box.width <= 0) return

    let left = rightEdgeOf(document.querySelector<HTMLElement>(LEFT_RAIL_SELECTOR)) - box.left
    const panel = document.querySelector<HTMLElement>(SIDE_PANEL_SELECTOR)
    if (panelOpen && panel) {
      const panelLeft = panel.offsetLeft + panel.offsetWidth - box.left
      if (box.width - panelLeft >= box.width * MIN_UNCOVERED_SHARE) left = panelLeft
    }

    const rightRail = document.querySelector<HTMLElement>(RIGHT_RAIL_SELECTOR)
    const rightRailBox = rightRail?.getBoundingClientRect()
    const right = rightRailBox && rightRailBox.width > 0 ? box.right - rightRailBox.left : 0

    const next = { left: clampInset(left, box.width), right: clampInset(right, box.width) }
    if (next.left !== insets.value.left || next.right !== insets.value.right) insets.value = next
  }

  useDocumentEvent('sentinel:sidebar-state', (event: Event) => {
    panelOpen = Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open)
    measure()
  })
  useWindowEvent('resize', measure)
  // The right rail folds (small screens only) once Vue has re-rendered it.
  watch(
    () => appStore.sideMenuOpen,
    () => void nextTick(measure),
  )
  onMounted(measure)

  return insets
}

/** The right edge of a visible element in viewport pixels, or 0 when it isn't there. */
function rightEdgeOf(chrome: HTMLElement | null): number {
  const box = chrome?.getBoundingClientRect()
  return box && box.width > 0 ? box.right : 0
}

/** Whole pixels, never negative and never more than the element is wide. */
function clampInset(pixels: number, width: number): number {
  return Math.round(Math.min(width, Math.max(0, pixels)))
}
