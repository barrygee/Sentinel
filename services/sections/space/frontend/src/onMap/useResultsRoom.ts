/**
 * Whether the FILTER pane's results list, which sits under the ON THE MAP
 * section and takes the height that section leaves, has too little room to
 * be worth showing.
 *
 * The section grows with its rows, an open row and the sky plot. Once fewer
 * than two result rows would fit under it, a sliver of one row is all the
 * list could show, so the caller hides the list and the section takes the
 * whole pane. Folding the section (or shutting its open row) frees the room
 * and the list comes back.
 *
 * The room is worked out from the section's natural height (its box plus
 * whatever its body is scrolling out of sight), not from the list's own
 * height. Hiding the list therefore cannot change the answer, so the list
 * never flickers on and off.
 */
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * Two result rows: BaseFilterPanel's rows are 63px (13px padding around a
 * two-line body), and the first one carries the 9px gap under the search box.
 */
export const MIN_RESULTS_ROOM_PX = 63 * 2 + 9

/**
 * @param sectionRoot - the ON THE MAP section's root element; its parent is the
 *   FILTER pane, whose foot is the bottom of the space the results can take.
 * @param sectionBody - the section's scrolling body, or null while folded.
 * @param sectionContent - the body's content, which keeps its natural height
 *   while the body scrolls, so watching it sees every row open and shut.
 * @returns `cramped`: true while the results should be hidden.
 */
export function useResultsRoom(
  sectionRoot: Ref<HTMLElement | null>,
  sectionBody: () => HTMLElement | null,
  sectionContent: Ref<HTMLElement | null>,
): { cramped: Ref<boolean> } {
  const cramped = ref(false)
  let observer: ResizeObserver | null = null

  function measure(): void {
    const root = sectionRoot.value
    const pane = root?.parentElement
    /* v8 ignore start -- only called after mount, when the section is in the pane. */
    if (!root || !pane) return
    /* v8 ignore stop */
    const body = sectionBody()
    // A folded body (display: none) scrolls nothing.
    const hiddenByScroll = body ? body.scrollHeight - body.clientHeight : 0
    const sectionBottom = root.getBoundingClientRect().bottom + hiddenByScroll
    const room = pane.getBoundingClientRect().bottom - sectionBottom
    cramped.value = room < MIN_RESULTS_ROOM_PX
  }

  onMounted(() => {
    // jsdom (the unit tests) has no ResizeObserver: the list then always shows.
    if (typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(measure)
    const root = sectionRoot.value
    /* v8 ignore start -- the template always renders the root and puts it in the pane. */
    if (root) observer.observe(root)
    if (root?.parentElement) observer.observe(root.parentElement)
    /* v8 ignore stop */
    if (sectionContent.value) observer.observe(sectionContent.value)
  })

  onBeforeUnmount(() => observer?.disconnect())

  return { cramped }
}
