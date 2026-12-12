/**
 * The waterfall's known-frequency markers: the saved (Frequency Manager)
 * frequencies drawn as dots along the top of the spectrum, their name popovers,
 * and snapping a tune onto one when it lands close by.
 *
 * Split out of `SdrWaterfall.vue` (refactor series C11). The component still
 * owns the plots and the span/zoom state; it passes those in and renders the
 * markers this returns.
 */
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import type { SdrStoredFrequency } from '../stores/sdr'
import { summariseKnownFrequencyLabels } from '../knownFrequencyLabelSummary'

/** Within this of the tuned frequency, a marker reads as "tuned". */
export const KNOWN_TUNED_MATCH_HZ = 1500
/** How close (on screen) a tune must land to a known frequency to snap onto it.
 *  Pixel-based so the snap distance feels the same at every zoom. */
export const SNAP_THRESHOLD_PX = 12
/** A dot's button is 24px wide: saved frequencies closer than this on screen
 *  would overlap each other's targets (WCAG 2.5.8) and clip each other's dots,
 *  so they are drawn as one run instead. Zooming in spreads them past this gap
 *  and every dot comes back. */
export const KNOWN_RUN_GAP_PX = 24
/** A run draws a full dot at each end, so it needs at least one button width
 *  between them; a group squeezed tighter than this is one counted dot. */
export const KNOWN_RUN_MIN_SPAN_PX = 24

/** The CSS class of a marker's root element; events inside it belong to the marker. */
const MARKER_SELECTOR = '.sdr-wf-known-marker'

/** One saved frequency inside a marker. */
export interface KnownFreqMember {
  id: string
  label: string
  frequencyHz: number
}

/**
 * One marker on the spectrum. A `dot` is a saved frequency (or several saved at
 * the very same frequency, or a group too tight to spread out, both shown with a
 * count). A `run` stands for saved frequencies too close to draw one by one: a
 * full dot on the first, a full dot on the last, and a dotted line between.
 */
export interface KnownFreqMarker {
  /** Stable identity: the member ids joined with `-`. */
  key: string
  kind: 'dot' | 'run'
  /** The dot's position, or a run's first frequency, as a percentage of the data box width. */
  leftPct: number
  /** A run's width (first to last frequency) as a percentage of the data box width; 0 for a dot. */
  spanPct: number
  count: number
  /** The accessible name: the summary lines joined. */
  label: string
  /** What the popover lists: the name, or for several the names summarised into ranges. */
  popoverLines: string[]
  members: KnownFreqMember[]
  /** The tuned member's name, shown as a persistent tag, or null when none is tuned. */
  tunedLabel: string | null
  /** Where the tuned member sits along a run, 0 (first) to 1 (last); 0.5 for a dot. */
  tunedFraction: number
}

/** The parts of the SDR store the markers read. */
export interface KnownFrequencySource {
  readonly frequencies: readonly SdrStoredFrequency[]
  readonly currentFreqHz: number
  readonly snapToKnown: boolean
  readonly displayKnownFrequencies: boolean
}

/** The sigplot AnnotationPlugin, as far as the markers use it. */
export interface KnownFrequencyAnnotationPlugin {
  clear_annotations: () => void
  /** The document `mouseup` listener the plugin adds in init (and never removes). */
  onmouseup?: EventListener
}

/** The spectrum plot, as far as the annotation plugin needs it. */
export interface KnownFrequencyAnnotationHost {
  add_plugin: (plugin: never, layer: number) => void
  remove_plugin: (plugin: never) => void
  redraw: () => void
}

/** What the component hands the markers. */
export interface KnownFrequencyMarkerOptions {
  source: KnownFrequencySource
  spanStartHz: Ref<number>
  spanEndHz: Ref<number>
  zoom: Ref<number>
  /** Width of the spectrum's data box in CSS pixels; > 0 once a frame has drawn. */
  dataBoxWidthPx: Ref<number>
  /** The visible window inside the span at the current zoom (and live pan). */
  zoomWindowHz: (spanStartHz: number, spanEndHz: number) => { winLo: number; winHi: number }
}

/** What the component renders and wires the plot handlers to. */
export interface KnownFrequencyMarkers {
  visibleKnownFreqs: ComputedRef<KnownFreqMarker[]>
  /** The marker whose popover was clicked open, by key, or null. */
  openKnownKey: Ref<string | null>
  toggleKnownMarker: (key: string) => void
  onKnownMarkerPointerEnter: (event: PointerEvent, key: string) => void
  onKnownMarkerPointerLeave: (key: string) => void
  isKnownPopoverShown: (key: string) => boolean
  isKnownMarkerEvent: (event: Event) => boolean
  snapToKnownFreqHz: (frequencyHz: number) => number
  attachAnnotationPlugin: (
    plot: KnownFrequencyAnnotationHost,
    plugin: KnownFrequencyAnnotationPlugin,
  ) => void
  detachAnnotationPlugin: () => void
}

/**
 * Builds the known-frequency markers for one waterfall. Call it during the
 * component's setup: it registers a document listener and watchers.
 */
export function useKnownFrequencyMarkers(
  options: KnownFrequencyMarkerOptions,
): KnownFrequencyMarkers {
  const { source, spanStartHz, spanEndHz, zoom, dataBoxWidthPx, zoomWindowHz } = options

  // Saved frequencies inside the visible window, projected to a percentage
  // across the data box. A marker is JUST a dot at the top of the trace — no
  // label over the signal; hovering or clicking it reveals the name. Frequencies
  // far enough apart each get their own dot on their exact frequency; ones
  // closer than KNOWN_RUN_GAP_PX chain into a run drawn from the first to the
  // last, so a dense block (PMR446's 48 channels) reads as one marked stretch
  // rather than a smear of half-hidden dots.
  const visibleKnownFreqs = computed<KnownFreqMarker[]>(() => {
    const spanLowHz = spanStartHz.value
    const spanHighHz = spanEndHz.value
    if (spanHighHz <= spanLowHz) return []
    const { winLo, winHi } = zoomWindowHz(spanLowHz, spanHighHz)
    const windowWidthHz = winHi - winLo
    // Grouping is a pixel question, so project onto the data box's width.
    // Whenever a marker is in-window the spectrum has had a frame, and that same
    // frame populated dataBoxWidthPx, so it is > 0 here.
    const boxWidthPx = dataBoxWidthPx.value
    const tunedHz = source.currentFreqHz
    const toPx = (frequencyHz: number) => ((frequencyHz - winLo) / windowWidthHz) * boxWidthPx
    // sigplot draws the carrier line at a whole pixel plus half
    // (`Math.round(px) + 0.5`, sigplot.accordion.js / mx.real_to_pixel), so a
    // dot snaps to that same column — at the raw fractional position it sat up
    // to a pixel beside the line, which reads as off-centre on HiDPI.
    const toSnappedPct = (frequencyHz: number) =>
      ((Math.round(toPx(frequencyHz)) + 0.5) / boxWidthPx) * 100

    const inWindow = source.frequencies
      .filter((frequency) => frequency.frequency_hz >= winLo && frequency.frequency_hz <= winHi)
      .sort((left, right) => left.frequency_hz - right.frequency_hz)

    // Walk left → right, opening a new group whenever the on-screen gap to the
    // previous frequency exceeds KNOWN_RUN_GAP_PX.
    const groups: KnownFreqMember[][] = []
    let lastPx = Number.NEGATIVE_INFINITY
    for (const frequency of inWindow) {
      const framePx = toPx(frequency.frequency_hz)
      const member: KnownFreqMember = {
        id: String(frequency.id),
        label: frequency.label,
        frequencyHz: frequency.frequency_hz,
      }
      if (groups.length === 0 || framePx - lastPx > KNOWN_RUN_GAP_PX) {
        groups.push([member])
      } else {
        groups[groups.length - 1].push(member)
      }
      lastPx = framePx
    }

    return groups.map((members): KnownFreqMarker => {
      const first = members[0]
      const last = members[members.length - 1]
      const tuned = members.find(
        (member) => Math.abs(member.frequencyHz - tunedHz) <= KNOWN_TUNED_MATCH_HZ,
      )
      const popoverLines =
        members.length === 1
          ? [first.label]
          : summariseKnownFrequencyLabels(members.map((member) => member.label))
      const shared = {
        key: members.map((member) => member.id).join('-'),
        count: members.length,
        label: popoverLines.join(', '),
        popoverLines,
        members,
        tunedLabel: tuned ? tuned.label : null,
      }
      const firstPct = toSnappedPct(first.frequencyHz)
      const lastPct = toSnappedPct(last.frequencyHz)
      const spanPx = ((lastPct - firstPct) / 100) * boxWidthPx
      if (spanPx >= KNOWN_RUN_MIN_SPAN_PX) {
        return {
          ...shared,
          kind: 'run',
          leftPct: firstPct,
          spanPct: lastPct - firstPct,
          tunedFraction: tuned
            ? (toSnappedPct(tuned.frequencyHz) - firstPct) / (lastPct - firstPct)
            : 0.5,
        }
      }
      // One frequency, or a group too tight for two end dots: a single dot.
      // Anchor it on the TUNED member's own stored frequency when there is one,
      // so it sits exactly on the carrier line sigplot draws there, else midway.
      // Still a stored known-frequency value (never currentFreqHz itself), so the
      // marker stays anchored to actual DB data.
      const positionHz = tuned ? tuned.frequencyHz : (first.frequencyHz + last.frequencyHz) / 2
      return {
        ...shared,
        kind: 'dot',
        leftPct: toSnappedPct(positionHz),
        spanPct: 0,
        tunedFraction: 0.5,
      }
    })
  })

  // Toggled by a click / tap on the dot; dismissed by an outside click or any
  // pan / zoom / tune that could move the markers out from under it.
  const openKnownKey = ref<string | null>(null)
  function toggleKnownMarker(key: string) {
    openKnownKey.value = openKnownKey.value === key ? null : key
  }
  // Hovering previews the same popover a click opens, and pointer-out hides it
  // again — unless that marker was clicked open, which keeps it until dismissed.
  const hoveredKnownKey = ref<string | null>(null)
  function onKnownMarkerPointerEnter(event: PointerEvent, key: string) {
    // Mouse only: a touch tap also fires pointerenter, and its click already
    // toggles the popover — a hover preview there would leave it stuck open.
    if (event.pointerType === 'mouse') hoveredKnownKey.value = key
  }
  function onKnownMarkerPointerLeave(key: string) {
    if (hoveredKnownKey.value === key) hoveredKnownKey.value = null
  }
  function isKnownPopoverShown(key: string): boolean {
    return openKnownKey.value === key || hoveredKnownKey.value === key
  }
  // True when an event originated on a marker (its dot button or popover). Keeps
  // a marker press from also tuning the radio (the plot mouse/touch handlers)
  // and an in-marker click from dismissing the open popover (below).
  function isKnownMarkerEvent(event: Event): boolean {
    return event.target instanceof HTMLElement && event.target.closest(MARKER_SELECTOR) !== null
  }
  useDocumentEvent('mousedown', (event: Event) => {
    if (openKnownKey.value === null || isKnownMarkerEvent(event)) return
    openKnownKey.value = null
  })
  watch([zoom, spanStartHz, spanEndHz, () => source.displayKnownFrequencies], () => {
    openKnownKey.value = null
    hoveredKnownKey.value = null
  })

  // Snap a target frequency to the nearest known frequency when it lands within
  // SNAP_THRESHOLD_PX of that marker — so a click near a known frequency jumps
  // exactly to it, and a tuner-bar drag settles onto it. Gated by the
  // Settings › SDR "Snap to Known Frequencies" toggle.
  function snapToKnownFreqHz(frequencyHz: number): number {
    if (!source.snapToKnown) return frequencyHz
    const spanLowHz = spanStartHz.value
    const spanHighHz = spanEndHz.value
    if (spanHighHz <= spanLowHz) return frequencyHz
    const { winLo, winHi } = zoomWindowHz(spanLowHz, spanHighHz)
    const boxWidthPx = dataBoxWidthPx.value
    if (boxWidthPx <= 0 || winHi <= winLo) return frequencyHz
    const thresholdHz = SNAP_THRESHOLD_PX * ((winHi - winLo) / boxWidthPx)
    let bestHz = frequencyHz
    let bestDistanceHz = thresholdHz
    for (const frequency of source.frequencies) {
      const distanceHz = Math.abs(frequency.frequency_hz - frequencyHz)
      if (distanceHz <= bestDistanceHz) {
        bestDistanceHz = distanceHz
        bestHz = frequency.frequency_hz
      }
    }
    return bestHz
  }

  // The HTML overlay (visibleKnownFreqs) does all the drawing; the sigplot
  // AnnotationPlugin that once drew a canvas line per frequency stays attached
  // but empty (cheap, harmless), cleared whenever the list or span changes.
  let annotationHost: KnownFrequencyAnnotationHost | null = null
  let annotationPlugin: KnownFrequencyAnnotationPlugin | null = null
  function syncKnownFrequencies() {
    if (!annotationPlugin) return
    annotationPlugin.clear_annotations()
    try {
      annotationHost?.redraw()
    } catch {
      /* noop */
    }
  }
  function attachAnnotationPlugin(
    plot: KnownFrequencyAnnotationHost,
    plugin: KnownFrequencyAnnotationPlugin,
  ) {
    annotationHost = plot
    annotationPlugin = plugin
    plot.add_plugin(plugin as never, 2)
    syncKnownFrequencies()
  }
  function detachAnnotationPlugin() {
    // sigplot's AnnotationPlugin registers a document `mouseup` listener in init
    // but never removes it in dispose() — after remove_plugin() zeroes its
    // `annotations` array, the stale listener throws on the next mouseup.
    // Detach it ourselves before disposing.
    try {
      if (annotationPlugin?.onmouseup) {
        document.removeEventListener('mouseup', annotationPlugin.onmouseup, false)
      }
    } catch {
      /* noop */
    }
    try {
      if (annotationPlugin) annotationHost?.remove_plugin(annotationPlugin as never)
    } catch {
      /* noop */
    }
    annotationPlugin = null
    annotationHost = null
  }
  watch(() => source.frequencies, syncKnownFrequencies, { deep: true })
  watch([spanStartHz, spanEndHz], syncKnownFrequencies)

  return {
    visibleKnownFreqs,
    openKnownKey,
    toggleKnownMarker,
    onKnownMarkerPointerEnter,
    onKnownMarkerPointerLeave,
    isKnownPopoverShown,
    isKnownMarkerEvent,
    snapToKnownFreqHz,
    attachAnnotationPlugin,
    detachAnnotationPlugin,
  }
}
