<template>
  <p class="settings-location-hint oma-offgrid-notice" role="status">
    Downloads need an internet connection, and Sentinel is off grid. To download an area, set
    <strong>App Wide Connectivity Mode</strong> (App Settings › GENERAL) to ONLINE and apply the
    change.
  </p>
</template>

<script setup lang="ts">
/**
 * `OffGridDownloadNotice` — tells the operator, before they pick an area, that
 * Offline Maps cannot download while Sentinel is off grid, and which setting
 * changes that. A new install starts off grid, so this is the first thing many
 * operators meet here. The parent decides when it shows.
 */
import '@sentinel/shell-api/settings/styles/locationFields.css'
</script>
