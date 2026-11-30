<template>
  <button
    type="button"
    class="theme-icon-toggle"
    :aria-label="`${subject}: ${isLight ? 'light' : 'dark'}. Switch to ${isLight ? 'dark' : 'light'}`"
    :data-tooltip="`${isLight ? 'Dark' : 'Light'} ${hintNoun}`"
    @click="emit('toggle')"
  >
    <!-- The mode it switches TO: a moon while light, a sun while dark. -->
    <svg
      v-if="isLight"
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
    >
      <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" />
    </svg>
    <svg
      v-else
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" />
    </svg>
  </button>
</template>

<script setup lang="ts">
/**
 * `ThemeIconToggle` — the sun / moon button that flips something between dark
 * and light. It only reports the click (`toggle`); the caller decides what
 * flips and when it is saved. Used for the Settings page's own theme and for
 * Map Style.
 */
defineProps<{
  /** Whether the thing it controls is light now. */
  isLight: boolean
  /** What it switches, for its accessible name ("Settings theme", "Map style"). */
  subject: string
  /** The word after Light / Dark in the hover hint: "mode" → "Light mode". */
  hintNoun: string
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<style scoped>
/* Square, at the search field's height and fill. */
.theme-icon-toggle {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--surface);
  color: var(--ink-secondary);
  cursor: pointer;
}

.theme-icon-toggle:hover {
  color: var(--ink-strong);
  background: var(--surface-pressed);
}

.theme-icon-toggle:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* The hover hint, in the app's tooltip look (BaseIconButton's rail tooltips):
   a black pill, opening to the LEFT because both buttons sit at a right edge.
   Shown on keyboard focus too. Touch devices hide [data-tooltip] pills
   globally (template.css). */
.theme-icon-toggle[data-tooltip]::before {
  content: attr(data-tooltip);
  position: absolute;
  right: calc(100% + 6px);
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 14px;
  background: var(--tooltip-bg);
  color: var(--tooltip-ink);
  font-family: var(--font-primary);
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 10001;
}

.theme-icon-toggle[data-tooltip]:is(:hover, :focus-visible)::before {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .theme-icon-toggle[data-tooltip]::before {
    transition: none;
  }
}
</style>
