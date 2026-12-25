<template>
  <button type="button" class="mesh-log-button">
    <slot />
  </button>
</template>

<script setup lang="ts">
/** A small text button in the log. `aria-pressed`, `disabled` and `click` fall through to it. */
</script>

<style scoped>
/* The app's filter chip (BaseChip): flat, with colour alone for its states. */
.mesh-log-button {
  min-height: 32px;
  padding: 0 14px;
  border: 0;
  background: var(--mesh-control-bg, rgb(255 255 255 / 6%));
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font: inherit;
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    color 0.15s,
    background 0.15s;
}

.mesh-log-button:hover:not(:disabled) {
  background: var(--mesh-control-hover-bg, rgb(255 255 255 / 12%));
  color: var(--mesh-accent-ink, #ffffff);
}

.mesh-log-button[aria-pressed='true'] {
  background: var(--mesh-selected-bg, rgb(255 255 255 / 20%));
  color: var(--mesh-accent-ink, #ffffff);
}

/* Keyboard focus fills the button (the app-wide ring is !important). */
.mesh-log-button:focus-visible {
  outline: none !important;
  background: var(--mesh-focus-bg, #ffffff);
  color: var(--mesh-focus-ink, #000000);
}

.mesh-log-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

@media (pointer: coarse) {
  .mesh-log-button {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mesh-log-button {
    transition: none;
  }
}
</style>
