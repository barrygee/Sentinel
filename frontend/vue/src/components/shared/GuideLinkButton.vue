<template>
  <!-- Absent when the deployment leaves the optional docs service out. -->
  <RouterLink
    v-if="docsDeployment.deployed"
    :to="`${GUIDE_BASE_PATH}/`"
    class="guide-link-btn"
    data-tooltip="GETTING STARTED"
  >
    <SectionIcon section-key="docs" class="guide-link-icon" />
    <span class="sr-only">Getting started</span>
  </RouterLink>
</template>

<script setup lang="ts">
/**
 * `GuideLinkButton` — the book-icon link to the getting-started guide, at the
 * right end of SDR Manager-only mode's top bar. A dim icon button like the
 * footer's; its tooltip opens leftwards so it stays on screen.
 */
import { useDocsDeploymentStore } from '@sentinel/shell-api/stores/docsDeployment'
import { GUIDE_BASE_PATH } from '@/router/docsRoute'
import SectionIcon from './SectionIcon.vue'

const docsDeployment = useDocsDeploymentStore()
</script>

<style scoped>
.guide-link-btn {
  width: 44px;
  height: 36px;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  position: relative;
  color: var(--rail-ink);
  opacity: 0.6;
  border-radius: 6px;
  text-decoration: none;
  transition:
    background 0.2s,
    opacity 0.2s;
}

.guide-link-btn:hover {
  background: rgba(var(--rail-ink-rgb), 0.08);
  opacity: 1;
}

.guide-link-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  opacity: 1;
}

/* The book is drawn on a 24px grid; this brings it in line with the footer's
   other 14–18px icons. */
.guide-link-icon {
  width: 16px;
  height: 16px;
}

.guide-link-btn[data-tooltip]::before {
  content: attr(data-tooltip);
  position: absolute;
  top: 50%;
  right: calc(100% + 6px);
  transform: translateY(-50%);
  background: var(--tooltip-bg);
  color: var(--tooltip-ink);
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.14em;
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

.guide-link-btn[data-tooltip]:hover::before {
  opacity: 1;
}

/* Touch screens can't dismiss a hover tooltip. */
@media (max-width: 768px) {
  .guide-link-btn[data-tooltip]::before {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .guide-link-btn,
  .guide-link-btn[data-tooltip]::before {
    transition: none;
  }
}
</style>
