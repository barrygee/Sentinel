<template>
  <!-- The WebGL canvas is opaque to assistive tech, so the container is exposed
       as a named region (WCAG 1.1.1 / 4.1.2) with an optional visually-hidden
       description that points screen-reader users at the accessible list/table
       equivalents of the on-map entities (the sidebar panels). -->
  <div
    ref="containerRef"
    class="map-container"
    role="region"
    :aria-label="regionLabel"
    :aria-describedby="regionDescription ? descriptionId : undefined"
  >
    <p v-if="regionDescription" :id="descriptionId" class="sr-only">{{ regionDescription }}</p>
  </div>
</template>

<script setup lang="ts">
// IMPORTANT: The MapLibre Map instance is stored as a plain module-level variable.
// Never put it in ref() or reactive() — Vue's Proxy wrapping breaks WebGL internals.
import { ref, onMounted, onUnmounted, useId } from 'vue'
import * as maplibregl from 'maplibre-gl'
import { ignoreOfflineTileErrors, setMapStyle } from '@sentinel/map-kit/utils/mapStyle'
import { MAP_ATTRIBUTION_CONTROL } from '@sentinel/map-kit/utils/mapAttribution'
import type { Map } from 'maplibre-gl'

// `regionLabel`/`regionDescription` are deliberately NOT named `ariaLabel` etc.:
// `aria-*` attributes on a component fall through to the root element instead of
// binding to a prop, so an `aria`-prefixed prop name would never receive a value.
const props = defineProps<{
  styleUrl: string
  /** Accessible name for the map region (e.g. "Air domain map"). */
  regionLabel: string
  /**
   * Optional visually-hidden description, surfaced via aria-describedby — used to
   * direct assistive-tech users to the list/table alternative of the map's data.
   */
  regionDescription?: string
  center?: [number, number]
  zoom?: number
  pitch?: number
  bearing?: number
}>()

const descriptionId = useId()

const emit = defineEmits<{
  'map-created': [map: Map]
  'map-removed': []
  'style-loaded': [map: Map]
}>()

const containerRef = ref<HTMLElement | null>(null)

/** Canvas size cap per axis — covers a 5K display at 2× (5120 px wide). */
const MAX_CANVAS_SIZE_PX = 8192

let map: Map | null = null

onMounted(() => {
  /* v8 ignore start -- containerRef is always bound by the time onMounted runs;
     this guard is purely defensive against a missing container element */
  if (!containerRef.value) return
  /* v8 ignore stop */
  map = new maplibregl.Map({
    container: containerRef.value,
    // No `style` here: the constructor cannot take a style transform, so the
    // style is set just below through `setMapStyle`, which applies the sprite
    // fix the bundled styles need under MapLibre 6.
    center: props.center ?? [0, 51.5],
    zoom: props.zoom ?? 6,
    pitch: props.pitch ?? 0,
    bearing: props.bearing ?? 0,
    // OpenStreetMap's licence requires a visible credit: see mapAttribution.
    attributionControl: MAP_ATTRIBUTION_CONTROL,
    // MapLibre cross-fades symbol layers over 300ms by default, so toggling the
    // LOCATION NAMES layer made the labels drift in rather than snap on. Zero
    // makes every symbol layer (labels included) appear instantly.
    fadeDuration: 0,
    // The default canvas cap (4096²) is smaller than a wide display at 2×, so
    // MapLibre would drop the pixel ratio and blur the map. Raising it keeps
    // full resolution; MapLibre still clamps to the GPU's MAX_TEXTURE_SIZE
    // if the hardware cannot go this large.
    maxCanvasSize: [MAX_CANVAS_SIZE_PX, MAX_CANVAS_SIZE_PX],
  })
  setMapStyle(map, props.styleUrl)
  ignoreOfflineTileErrors(map)

  map.on('load', () => {
    map?.resize()
  })

  map.on('style.load', () => {
    if (map) emit('style-loaded', map)
  })

  emit('map-created', map)
  ;(window as unknown as { map?: maplibregl.Map }).map = map
})

onUnmounted(() => {
  /* v8 ignore start -- map is always set after a successful mount, so the false
     branch pairs with the defensive container guard in onMounted and is
     unreachable in a normal mount/unmount cycle */
  if (map) {
    map.remove()
    map = null
    emit('map-removed')
  }
  /* v8 ignore stop */
})

function getMap(): Map | null {
  return map
}

defineExpose({ getMap })
</script>

<style>
.map-container {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  /* Match the filtered map background colour so any sub-pixel seams between
     world copies blend in instead of showing the page's black behind the canvas. */
  background-color: #2d3548;
}

/* The same seam filler for the light basemap — its water colour (it is drawn
   undimmed, so as the style declares it). Keyed on `data-map-theme`: the
   basemap has its own palette, independent of the interface, which is always
   dark. */
:root[data-map-theme='light'] .map-container {
  background-color: #aad3df;
}

#map {
  position: absolute;
  top: var(--nav-height);
  bottom: var(--footer-height);
  width: 100%;
}

/* Settles the dark basemap beneath the overlays: the aircraft, vessels and
   rings are the subject, the map is the ground. */
.maplibregl-canvas {
  filter: brightness(0.65) saturate(0.85);
}

/* The light basemap is OpenStreetMap's default palette and is shown as it is:
   any dimming turns its cream land and pale blue sea into a muddy khaki and
   slate, which is not the map the operator chose. Overlays switch to black ink
   on it (`overlayAccentColor`) to stay the subject. */
:root[data-map-theme='light'] .maplibregl-canvas {
  filter: none;
}

.maplibregl-ctrl-group {
  background-color: var(--map-bar-bg) !important;
  border: 1px solid var(--rail-border) !important;
  border-radius: 0 !important;
  box-shadow: none !important;
}

.maplibregl-ctrl-group button + button {
  border-top: 1px solid var(--rail-border) !important;
}

.maplibregl-ctrl-icon {
  filter: invert(1) brightness(1.2) !important;
}

.maplibregl-ctrl-group button:hover {
  background-color: rgba(var(--rail-ink-rgb), 0.06) !important;
}

.maplibregl-ctrl-compass .maplibregl-ctrl-icon {
  filter: invert(1) brightness(2) !important;
}

.maplibregl-ctrl-group button {
  cursor: pointer;
  transition:
    opacity 0.2s,
    color 0.2s;
}

.maplibregl-ctrl-top-right {
  right: 14px;
  top: 12px;
}

/* The map credit (see utils/mapAttribution). A section map fills the window
   beneath the shell's frame, so MapLibre's bottom-right corner would sit under
   the footer and the 44px right-hand rail (IconRail): lift it into the visible
   map. Scoped to this component's root, so the small maps embedded in Settings
   keep MapLibre's own corner. */
.map-container .maplibregl-ctrl-bottom-right {
  bottom: var(--footer-height);
  right: 44px;
}

/* Drawn straight on the map in plain black, with no box or glow, so it stays
   out of the way (the owner's choice). It reads clearly on the light basemap
   but is deliberately faint on the dark one. */
/* `.maplibregl-map` raises specificity over the general
   `.maplibregl-ctrl:not(.maplibregl-ctrl-group)` border rule further down. */
.maplibregl-map .maplibregl-ctrl.maplibregl-ctrl-attrib,
.maplibregl-map .maplibregl-ctrl.maplibregl-ctrl-attrib.maplibregl-compact {
  background: none;
  border: none !important;
  box-shadow: none;
  color: #000000;
  font-family: var(--font-primary);
  font-size: 11px;
  text-shadow: none;
}

.maplibregl-ctrl-attrib a {
  color: inherit;
}

.maplibregl-ctrl-attrib a:focus-visible,
.maplibregl-ctrl-attrib-button:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 1px;
}

/* MapLibre draws the toggle as an (i) disc image on a white circle. Replace it
   with a plain letter "i" in the credit's own ink and font, so it reads as part
   of the text. The summary keeps MapLibre's "Toggle attribution" name. */
.maplibregl-ctrl-attrib .maplibregl-ctrl-attrib-button {
  background: none;
  border-radius: 0;
  color: inherit;
  font-family: var(--font-primary);
  font-size: 13px;
  font-weight: inherit;
  line-height: 24px;
  text-align: center;
}

.maplibregl-ctrl-attrib .maplibregl-ctrl-attrib-button::before {
  content: 'i';
}

/* While the full credit is showing, the (i) adds nothing, so it is hidden
   and the text takes its space. It appears once the credit collapses (on the
   first drag), as the way to open the credit again. */
.maplibregl-map .maplibregl-ctrl-attrib.maplibregl-compact-show .maplibregl-ctrl-attrib-button {
  display: none;
}

.maplibregl-map .maplibregl-ctrl-attrib.maplibregl-compact-show {
  padding-right: 0;
}

/* MapLibre rings the toggle in blue on any focus, a mouse click included.
   Show a ring only for keyboard focus (WCAG 2.4.7), in Sentinel's colour (the
   :focus-visible rule above). */
.maplibregl-ctrl-attrib .maplibregl-ctrl-attrib-button:focus {
  box-shadow: none;
}

.maplibregl-ctrl:not(.maplibregl-ctrl-group) {
  border: 1px solid var(--rail-border) !important;
  border-radius: 0 !important;
}

.maplibregl-ctrl button {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif !important;
  letter-spacing: 0.08em !important;
  font-weight: 600 !important;
  transition:
    opacity 0.2s,
    color 0.2s !important;
}

@keyframes marker-circle-draw {
  to {
    stroke-dashoffset: 0;
  }
}

/* (The former marker-dot-pulse / marker-dot-end-pulse keyframes are gone —
   the ⊙ marker's dot is now static solid white by design.) */

/* NB: no `position` here. MapLibre positions a marker element itself, with
   `.maplibregl-marker { position: absolute }` plus a transform — and this rule
   has the same specificity, so declaring `position: relative` took that
   absolute positioning away. The element then sat in the canvas container's
   normal flow, where every marker after the first was pushed 60px down the
   page by the ones before it and its transform carried it that far off its own
   coordinates. Constant in pixels, so it reads as a small error zoomed in and a
   wild one zoomed out. */
.user-location-marker,
.space-user-location-marker {
  cursor: pointer;
  width: 60px;
  height: 60px;
  overflow: visible;
  /* Above the passive label markers, like the SDR sites below, so the tag on
     hover isn't swallowed by a nearby airport label. */
  z-index: 1;
  line-height: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
}

/* This machine's tag — the same pill the SDR sites show (rules below). */
.user-location-marker:hover .sdr-manager-map-marker-info,
.space-user-location-marker:hover .sdr-manager-map-marker-info {
  display: flex;
}

.user-location-marker svg,
.space-user-location-marker svg {
  overflow: visible;
}

/* ── SDR host sites (SdrManagerSitesControl) ──────────────────────────────────────
   The ⊙ mark again — same size and shape as the user-location marker — with
   the site's details in a pill butted against it, built like the map's own
   right-click menu so the two read as one piece of map furniture. The whole
   marker is one button: clicking the mark or its details opens that host in
   Settings.

   NB: no `position` here — see the note on `.user-location-marker` above.
   The z-index lifts the button above the passive label markers (airports,
   aircraft) that share the canvas container at z-index 0: MapLibre stacks
   markers in DOM order, which follows fetch/style-load timing, so without it
   a nearby airport label can land on top and swallow the hover and click. */
.sdr-manager-map-marker,
.sdr-manager-cluster-marker {
  z-index: 1;
}

.sdr-manager-map-marker {
  display: block;
  width: 60px;
  height: 60px;
  padding: 0;
  border: none;
  background: none;
  overflow: visible;
  cursor: pointer;
  line-height: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
}

.sdr-manager-map-marker-mark {
  display: block;
  width: 60px;
  height: 60px;
  overflow: visible;
  /* Above the details pill, which starts at this mark's own centre: the pill
     has a circle masked out of its leading edge so the ⊙ shows through, and
     stacking the mark on top keeps the ring crisp against it. */
  position: relative;
  z-index: 3;
}

.sdr-manager-map-marker-mark svg {
  overflow: visible;
}

/* The mark is a circle in the middle of a large transparent box, so the default
   outline would float well clear of it — the ring itself lights up instead. */
.sdr-manager-map-marker:focus-visible {
  outline: none;
}

.sdr-manager-map-marker:focus-visible svg circle:first-of-type {
  stroke: var(--color-accent);
  stroke-width: 3.4;
}

/* The details pill. Starts at the mark's centre and has a circle masked out of
   its leading edge, so the ⊙ stays whole and the panel appears to hang off it —
   the same construction the "SET LOCATION" menu uses. */
.sdr-manager-map-marker-info {
  position: absolute;
  left: 30px;
  top: 50%;
  transform: translateY(-50%);
  display: none;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 2px;
  min-height: 42px;
  /* Left padding clears the mark's full box, not just the masked circle, so no
     text sits under the ⊙ it hangs off. */
  padding: 6px 14px 6px 32px;
  background: #000;
  border-radius: 6px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.9);
  white-space: nowrap;
  text-align: left;
  -webkit-mask-image: radial-gradient(circle 16px at 0 50%, transparent 16px, black 16.5px);
  mask-image: radial-gradient(circle 16px at 0 50%, transparent 16px, black 16.5px);
  z-index: 2;
}

/* Shown while the pointer is over the marker and while it holds keyboard focus,
   so what the button will open is legible either way round. */
.sdr-manager-map-marker:hover .sdr-manager-map-marker-info,
.sdr-manager-map-marker:focus-visible .sdr-manager-map-marker-info {
  display: flex;
}

/* A count's tag: the same pill, listing the marks it stands for. The count is
   32px across, not 60, so the pill starts at its centre — 16px in — and the
   pill's 16px masked circle is exactly the count's ring. The count's own
   styles centre its digits; the tag's lines read from the left. */
.sdr-manager-cluster-marker {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
}

.sdr-manager-cluster-marker .sdr-manager-map-marker-info {
  left: 16px;
}

.sdr-manager-cluster-marker:hover .sdr-manager-map-marker-info,
.sdr-manager-cluster-marker:focus-visible .sdr-manager-map-marker-info {
  display: flex;
}

.sdr-manager-map-marker-name {
  display: flex;
  align-items: center;
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  line-height: 1.2;
  text-transform: uppercase;
}

.sdr-manager-map-marker-meta,
.sdr-manager-map-marker-coords {
  display: flex;
  align-items: center;
  /* Indented past the status dot so they line up with the name itself, leaving
     the dot hanging clear of the column like a bullet. */
  padding-left: 12px;
  color: rgba(255, 255, 255, 0.45);
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.12em;
  line-height: 1.2;
  text-transform: uppercase;
}

/* Reachability, matching the dot the SDR settings rows use. Not the only
   carrier of the state: the marker's accessible name says it in words. */
.sdr-manager-map-marker-status {
  display: inline-block;
  position: relative;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  border-radius: 50%;
  background: #555;
  flex-shrink: 0;
}

.sdr-manager-map-marker-status--online {
  background: var(--color-accent);
}

.sdr-manager-map-marker-status--offair {
  background: #ef4444;
}

.sentinel-context-menu {
  position: absolute;
  background: #000;
  border: none;
  padding: 4px 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  z-index: 9999;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.9);
  min-width: 180px;
  cursor: default;
}

.sentinel-context-menu-item {
  padding: 8px 16px;
  cursor: pointer;
  white-space: nowrap;
}

.sentinel-context-menu-item:hover {
  background: rgba(255, 255, 255, 0.06);
}
</style>
