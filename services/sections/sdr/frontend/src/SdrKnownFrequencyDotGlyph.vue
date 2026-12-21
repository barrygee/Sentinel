<script setup lang="ts">
/**
 * One green known-frequency dot (the dot of the SENTINEL ⊙ mark), on a small
 * disc that masks the carrier line sigplot draws underneath. Used for a single
 * marker and for both ends of a run.
 */
import './SdrKnownFrequencyDotGlyph.css'
</script>

<template>
  <span class="sdr-wf-known-dot" aria-hidden="true">
    <svg
      class="sdr-wf-known-dot-glyph"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      overflow="visible"
    >
      <circle cx="7" cy="7" r="2.8" style="fill: var(--accent)" />
    </svg>
  </span>
</template>
