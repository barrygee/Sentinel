<template>
  <div class="no-url-overlay">
    <section class="no-url-overlay-box" aria-labelledby="no-url-overlay-title">
      <h2 id="no-url-overlay-title" class="no-url-overlay-title">
        <span class="no-url-overlay-title-accent">{{ domain.toUpperCase() }}</span>
        <span class="no-url-overlay-title-main">{{ title }}</span>
      </h2>
      <p class="no-url-overlay-msg">{{ message }}</p>
      <BaseButton class="no-url-overlay-btn" variant="primary" @click="emit('openSettings')"
        >OPEN SETTINGS</BaseButton
      >
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * The full-screen "this section has nothing to show" card: the section's name,
 * a one-line title, an explanation and an OPEN SETTINGS action. Drawn like a
 * Settings group card — flat card on the plain canvas, the Settings type
 * scale and the primary button — so the two read as one design.
 *
 * Purely presentational — the caller decides *when* it shows (MapTilesGate
 * on missing map tiles, Space's TLE gate on an empty TLE database, the AIR,
 * SEA and COMMS source notices on a missing SDR). While any instance is mounted the surrounding
 * map chrome (left sidebar rail + panel, right-hand map control rail, footer
 * toggle, MapLibre controls) is suppressed through the `body[data-no-data]`
 * flag, so nothing peeks through or takes focus behind it.
 *
 * `keepMapChrome` skips that flag, for a card that covers one layer of a
 * section rather than the whole of it (COMMS's APRS with no off-grid source):
 * the rails stay up, drawn over the card, so the operator can switch to a
 * layer that needs no source. Read once at mount.
 * Instances are counted so two overlapping gates never clear each other's flag.
 *
 * The `no-url-overlay-*` class names are load-bearing: the e2e specs target them.
 */
import { onMounted, onUnmounted } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'

const props = defineProps<{
  domain: string
  title: string
  message: string
  /** Leave the map rails and controls visible (see above). */
  keepMapChrome?: boolean
}>()
const emit = defineEmits<{ openSettings: [] }>()

// Captured at mount so the acquire and release always pair up.
const hidesMapChrome = !props.keepMapChrome

onMounted(() => {
  if (hidesMapChrome) acquireNoDataChrome()
})
onUnmounted(() => {
  if (hidesMapChrome) releaseNoDataChrome()
})
</script>

<script lang="ts">
let mountedOverlays = 0

/** Raise the body flag that hides the map chrome (ref-counted). */
export function acquireNoDataChrome(): void {
  mountedOverlays += 1
  document.body.dataset.noData = 'true'
}

/** Drop the body flag once the last overlay has gone. Removing the attribute
 *  (vs setting 'false') keeps the `body[data-no-data]` selector accurate. */
export function releaseNoDataChrome(): void {
  mountedOverlays = Math.max(0, mountedOverlays - 1)
  if (mountedOverlays === 0) delete document.body.dataset.noData
}
</script>

<style scoped>
/* Fills the space between the nav bar and the footer, above the map: the
   plain Settings canvas with the card centred on it. */
.no-url-overlay {
  position: fixed;
  top: var(--nav-height);
  bottom: var(--footer-height);
  left: 0;
  right: 0;
  z-index: 500;
  /* The Settings page's step-up type sizes (SettingsPanel.css), so the card's
     text matches a Settings card's exactly. */
  --settings-text-caption: 11px;
  --settings-text-body: 14.5px;
  --settings-text-value: 15px;
  background-color: var(--canvas);
  display: flex;
  padding: 16px;
  overflow-y: auto;
  /* Space for a scrollbar on both sides, so one appearing in a short window
     doesn't push the card off centre. */
  scrollbar-gutter: stable both-edges;
}

/* A Settings group card: one step up from the canvas, no border, no radius. */
.no-url-overlay-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  max-width: 560px;
  /* Centred both ways by auto margins rather than align/justify-content:
     when the window is too short for the card, flex centring pushes its top
     out of reach above the scroll area, while auto margins fall back to the
     top and let it scroll. */
  margin: auto;
  padding: 18px 20px 20px;
  background: var(--surface-card);
}

.no-url-overlay-title {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  font: inherit;
}

/* The section name, in the group-card heading style. */
.no-url-overlay-title-accent {
  font-family: var(--font-primary);
  font-size: var(--settings-text-caption);
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--ink-secondary);
}

/* The title, in the setting-row label style. */
.no-url-overlay-title-main {
  font-family: var(--font-primary);
  font-size: var(--settings-text-value);
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--ink-strong);
}

/* The explanation, in the setting-row description style. */
.no-url-overlay-msg {
  margin: 0;
  font-family: var(--font-primary);
  font-size: var(--settings-text-body);
  font-weight: 400;
  line-height: 1.55;
  color: var(--ink-secondary);
}

.no-url-overlay-btn {
  margin-top: 6px;
}

@media (min-width: 769px) {
  .no-url-overlay-box {
    padding: 22px 28px 28px;
  }
}

/* While an overlay is up the section has nothing to show, so the surrounding
   map chrome is suppressed: the left sidebar rail + panel, the right-hand map
   control rail (zoom, location, layers), the footer's panel toggle, and the
   MapLibre controls. display:none (not just paint over) also
   pulls them out of the tab order, so nothing is focusable behind the overlay.
   The flag is the ref-counted body[data-no-data] set below. */
:global(body[data-no-data] #map-sidebar-rail),
:global(body[data-no-data] #map-sidebar),
:global(body[data-no-data] #map-sidebar-btn),
:global(body[data-no-data] .map-side-rail),
:global(body[data-no-data] .maplibregl-control-container) {
  display: none !important;
}
</style>
