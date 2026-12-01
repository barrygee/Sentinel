<template>
  <!-- The four-square grid every FILTER rail uses for its "everything" sub-tab
       (ALL AIRCRAFT, ALL SATELLITES, ...), so the choice looks the same in each
       section. Decorative: the rail button carries the name. Colour follows
       currentColor; size defaults to the rail's 19px. -->
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="13" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="3" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="13" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
  </svg>
</template>

<script setup lang="ts">
/** The shared "everything" FILTER glyph; `size` is its width and height in px. */
withDefaults(defineProps<{ size?: number }>(), { size: 19 })
</script>
