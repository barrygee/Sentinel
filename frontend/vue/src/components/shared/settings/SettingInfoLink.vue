<template>
  <a
    class="setting-info-link"
    :href="href"
    target="_blank"
    rel="noopener noreferrer"
    :aria-label="`${label} (opens in a new tab)`"
    :data-tooltip="label"
  >
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4" />
      <circle cx="8" cy="4.6" r="0.95" fill="currentColor" />
      <path d="M8 7v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </svg>
  </a>
</template>

<script setup lang="ts">
/**
 * A small ⓘ beside a setting's title that opens outside documentation for it
 * in a new tab — for a setting whose description can't hold the detail an
 * operator may need (e.g. what an APRS-IS server is). Named for screen readers
 * by `label`, since the icon alone says nothing, and showing `label` in the
 * app's black-pill tooltip (`BaseIconButton`'s look) on hover and on keyboard
 * focus, rather than the browser's slow native `title`.
 */
defineProps<{
  /** Where the documentation is. */
  href: string
  /** What the link opens, e.g. "APRS-IS connection docs". */
  label: string
}>()
</script>

<style scoped>
.setting-info-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* WCAG 2.2 target size: 24px, though the glyph is smaller. */
  min-width: 24px;
  min-height: 24px;
  margin-left: 4px;
  vertical-align: middle;
  color: var(--ink-secondary);
  border-radius: 50%;
}

.setting-info-link:hover {
  color: var(--ink-strong);
}

.setting-info-link:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

/* The app's tooltip pill (as BaseIconButton draws it), opening to the right. */
.setting-info-link[data-tooltip]::before {
  content: attr(data-tooltip);
  position: absolute;
  left: calc(100% + 6px);
  top: 50%;
  transform: translateY(-50%);
  background: var(--tooltip-bg);
  color: var(--tooltip-ink);
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
  padding: 0 14px;
  height: 28px;
  display: flex;
  align-items: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 10001;
}

.setting-info-link[data-tooltip]:hover::before,
.setting-info-link[data-tooltip]:focus-visible::before {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .setting-info-link[data-tooltip]::before {
    transition: none;
  }
}
</style>
