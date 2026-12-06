<template>
  <p class="settings-location-hint oma-coverage-note">
    Every download works in every theme. The Space globe is always available offline, with nothing
    to download. Use WHOLE WORLD so the flat maps cover the whole world offline, or draw an area for
    full detail where you need it.
  </p>
</template>

<script setup lang="ts">
/**
 * `OfflineCoverageNote` — the line at the top of Offline Maps saying what is
 * offline without a download, and what a download covers. Themes are repaints
 * of the same tiles (see `basemapStyleUrl`), so one download serves them all,
 * and the Space globe is drawn from Natural Earth data bundled with the app.
 * The world-to-z6 `surroundings.pmtiles` is not mentioned: it is git-ignored,
 * so a fresh install may not have it, and WHOLE WORLD is the way to be sure.
 */
import '@sentinel/shell-api/settings/styles/locationFields.css'
</script>
