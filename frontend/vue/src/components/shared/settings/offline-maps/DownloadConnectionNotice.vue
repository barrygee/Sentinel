<template>
  <p class="settings-location-hint oma-connection-notice">
    Downloading an area needs an internet connection. Once it is saved, the area works without one.
  </p>
</template>

<script setup lang="ts">
/**
 * `DownloadConnectionNotice` — tells the operator, before they pick an area,
 * that this download is the one thing on the maps that needs the internet
 * (ADR 0011): everything else in Sentinel runs off grid.
 */
import '@sentinel/shell-api/settings/styles/locationFields.css'
</script>
