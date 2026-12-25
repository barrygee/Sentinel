<template>
  <p class="mesh-pane-note" :class="{ 'mesh-pane-note--error': error }">
    <slot />
  </p>
</template>

<script setup lang="ts">
/** A line of explanation in a radio pane, or with `error` what went wrong. */
defineProps<{ error?: boolean }>()
</script>

<style scoped>
.mesh-pane-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-pane-note--error {
  color: var(--mesh-ink, #ffffff);
}
</style>
