<template>
  <span class="mesh-hidden-text"><slot /></span>
</template>

<script setup lang="ts">
/** Text for screen readers only, beside a mark that says the same to the eye. */
</script>

<style scoped>
.mesh-hidden-text {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
