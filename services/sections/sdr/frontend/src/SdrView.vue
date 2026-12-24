<script setup lang="ts">
import SdrWaterfall from './SdrWaterfall.vue'
import SdrDecodeDock from './SdrDecodeDock.vue'
import { useSdrStore } from './stores/sdr'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

// The decoder dock is shown while digital-voice decoding is on (the DMR button in
// SdrPanel toggles store.digitalEnabled, read as store.decodeDockOpen). A
// background APRS decode is Comms's and never opens it. The waterfall raises its
// own bottom to make room (see its CSS).
const sdrStore = useSdrStore()
const themeStore = useThemeStore()
</script>

<template>
  <!-- `theme-dark`: the spectrum trace, its grid and the waterfall are an
       instrument, and the waterfall's colour ramp is calibrated against black.
       The page keeps the dark palette under LIGHT too, exactly like the map —
       the SDR panel's LIST tabs beside it are the parts that follow the theme. -->
  <div id="sdr-page" class="theme-dark" data-domain="sdr">
    <h1 class="sr-only">SDR — radio spectrum</h1>
    <!-- Keyed by theme: its canvas colours are read once, as the plots are built. -->
    <SdrWaterfall :key="themeStore.mapTheme" />
    <SdrDecodeDock v-if="sdrStore.decodeDockOpen" />
  </div>
</template>

<style>
/* Dock height ≈ 1/3 of the waterfall's height: with the dock taking a quarter of
   the available area, the waterfall keeps three quarters (dock = 1/3 of that).
   Defined here so both the dock and the waterfall (#sdr-waterfall.decode-open)
   inherit the same value and stay in lockstep. */
#sdr-page {
  --sdr-dock-height: calc((100vh - var(--nav-height) - var(--footer-height)) / 4);
}
</style>
