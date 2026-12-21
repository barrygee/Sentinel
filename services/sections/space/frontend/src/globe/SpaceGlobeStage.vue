<script setup lang="ts">
/**
 * The globe itself: the WebGL canvas and the HTML layer laid over it (the
 * satellite markers with their name and altitude, country names and the home
 * marker).
 *
 * The canvas is one keyboard stop (arrows turn the globe, + and − zoom, Home
 * returns to the start view), described for screen readers by the hidden
 * instructions. The overlay is decoration, hidden from assistive tech: the
 * satellites stay listed, with their position and altitude, in the FILTER and
 * PASSES panes of the map sidebar.
 */
import { ref, toRef, watch } from 'vue'
import { useGlobeScene, type GlobeStatus } from '../composables/useGlobeScene'
import type { LatLon } from './geo'
import type { GlobeSatellite } from './globeSatellite'
import type { GlobeViewInsets } from './globeScene'

const props = defineProps<{
  /** The operator's location: the start view and home marker (null while unknown). */
  home: LatLon | null
  satellites: GlobeSatellite[]
  trackVisible: boolean
  /** The one satellite whose ground track shows (hovered, else selected), or null. */
  trackOwnerNoradId: string | null
  footprintVisible: boolean
  /** The globe turns slowly on its own. */
  autoRotate: boolean
  followedNoradId: string | null
  /** What the side panel and rails cover of the stage: the globe centres in the rest. */
  viewInsets: GlobeViewInsets
}>()

const emit = defineEmits<{
  /** The globe finished loading (`ready`) or can't run here (`unavailable`). */
  'status-change': [status: GlobeStatus]
  /** The viewer clicked a satellite (its NORAD id) or empty space (null). */
  select: [noradId: string | null]
  /** The pointer moved onto a satellite (its NORAD id) or off every one (null). */
  hover: [noradId: string | null]
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const overlay = ref<HTMLElement | null>(null)
const globe = useGlobeScene(canvas, overlay, toRef(props, 'home'), {
  satellites: toRef(props, 'satellites'),
  trackVisible: toRef(props, 'trackVisible'),
  trackOwnerNoradId: toRef(props, 'trackOwnerNoradId'),
  footprintVisible: toRef(props, 'footprintVisible'),
  autoRotate: toRef(props, 'autoRotate'),
  followedNoradId: toRef(props, 'followedNoradId'),
  viewInsets: toRef(props, 'viewInsets'),
  onSelect: (noradId) => emit('select', noradId),
  onHover: (noradId) => emit('hover', noradId),
})

watch(globe.status, (status) => emit('status-change', status))

function onKeydown(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (globe.handleKey(event.key)) event.preventDefault()
}

defineExpose({
  zoomIn: globe.zoomIn,
  zoomOut: globe.zoomOut,
  goHome: globe.goHome,
  flyToSatellite: globe.flyToSatellite,
})
</script>

<template>
  <div class="globe-stage" :class="{ 'globe-stage--ready': globe.status.value === 'ready' }">
    <canvas
      ref="canvas"
      class="globe-canvas"
      tabindex="0"
      role="application"
      aria-roledescription="3D globe"
      aria-label="Satellites on a 3D globe"
      aria-describedby="space-globe-keyboard-help"
      @keydown="onKeydown"
    />
    <p id="space-globe-keyboard-help" class="sr-only">
      Arrow keys turn the globe. Plus and minus zoom in and out. Home returns to your location.
      Satellites are listed in the Filter and Passes panels of the map sidebar.
    </p>
    <div ref="overlay" class="globe-overlay" aria-hidden="true" />
  </div>
</template>

<style scoped>
.globe-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  /* Fades in once the map is painted, so the globe never flashes half-drawn. */
  opacity: 0;
  transition: opacity 0.6s ease;
}

.globe-stage--ready {
  opacity: 1;
}

.globe-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  /* The globe handles its own drag and pinch. */
  touch-action: none;
}

/* The global focus ring (a11y.css) sits 2px outside its element, which the
   stage's overflow would clip on a full-bleed canvas: draw it just inside.
   !important because the global rule is !important. */
.globe-canvas:focus-visible {
  outline-offset: -2px !important;
}

.globe-canvas.globe-canvas--over-object {
  cursor: pointer;
}

.globe-canvas.globe-canvas--dragging {
  cursor: grabbing;
}

.globe-overlay {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

/* The overlay elements are created by the globe's TypeScript, so they're
   reached with :deep(). Positions come from inline transforms set every frame. */
.globe-overlay :deep(> div) {
  position: absolute;
  top: 0;
  left: 0;
  white-space: nowrap;
  will-change: transform;
}

/* !important: the marker rules below set their own display (flex rows) with
   the same specificity, and hiding must win over all of them. */
.globe-overlay :deep(.globe-overlay--hidden) {
  display: none !important;
}

/* Country names as the dark basemap sets them (dimmed with the map). */
.globe-overlay :deep(.globe-country-label) {
  font:
    400 12px 'Noto Sans',
    sans-serif;
  text-transform: uppercase;
  color: #676e72;
  text-shadow:
    0 0 1px rgba(9, 14, 35, 0.7),
    0 0 2px rgba(9, 14, 35, 0.5);
}

.globe-overlay :deep(.globe-home-marker) {
  width: 60px;
  height: 60px;
  margin: -30px 0 0 -30px;
}

.globe-overlay :deep(.globe-home-marker svg) {
  display: block;
}

/* A satellite, laid out as on the flat map: the 36px glyph centred on its
   position, the corner bracket round the selected one, and the map's own
   `.iss-label` pill (SpaceMap.vue) 26px to the right, centred on it. */
.globe-overlay :deep(.globe-sat) {
  width: 0;
  height: 0;
  color: #fff;
}

.globe-overlay :deep(.globe-sat--active) {
  z-index: 2;
}

.globe-overlay :deep(.globe-sat-glyph),
.globe-overlay :deep(.globe-sat-bracket) {
  position: absolute;
  left: -18px;
  top: -18px;
}

.globe-overlay :deep(.globe-sat-glyph svg),
.globe-overlay :deep(.globe-sat-bracket svg) {
  display: block;
}

/* Every satellite is framed, as on the flat map: black at rest, white while
   hovered (it owns the track), the accent when selected. */
.globe-overlay :deep(.globe-sat-bracket) {
  color: #000;
}

.globe-overlay :deep(.globe-sat--hovered .globe-sat-bracket) {
  color: #fff;
}

.globe-overlay :deep(.globe-sat--active .globe-sat-bracket) {
  color: var(--accent);
}

.globe-overlay :deep(.globe-sat-label) {
  position: absolute;
  left: 26px;
  top: 0;
  transform: translateY(-50%);
}

@media (prefers-reduced-motion: reduce) {
  .globe-stage {
    transition: none;
  }
}
</style>
