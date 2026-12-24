<template>
  <div class="comms-aprs-prose"><slot /></div>
</template>

<script setup lang="ts">
/**
 * CommsAprsProse — wraps the free-text fields of an expanded APRS row (path,
 * comment, message text) so they read as prose rather than readings.
 */
</script>

<style scoped>
/* Only the free-text fields deviate from the shared cell styling the Space
   pane uses for telemetry: they wrap rather than being ellipsized at the
   column edge (a raw frame is unreadable truncated to one line) and take the
   size, weight and colour of that pane's NOTES list, so prose reads the same in
   both panels. */
.comms-aprs-prose {
  display: contents;
  --ba-cell-value-white-space: normal;
  --ba-cell-value-word-break: break-word;
  --ba-cell-align: flex-start;
  --ba-cell-value-font-size: 13px;
  --ba-cell-value-font-weight: 400;
  --ba-cell-value-line-height: 1.45;
  --ba-cell-value-letter-spacing: normal;
  --ba-cell-value-color: rgba(var(--ink-rgb), 0.82);
}
</style>
