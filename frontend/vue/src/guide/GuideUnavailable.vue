<template>
  <GuideSurface :pinned="pinned" data-testid="guide-unavailable" @keydown.esc="closeGuide">
    <GuideHeader @close="closeGuide" />
    <section aria-labelledby="guide-unavailable-heading">
      <h1
        id="guide-unavailable-heading"
        ref="headingRef"
        class="guide-unavailable-heading"
        tabindex="-1"
      >
        Guide unavailable
      </h1>
      <p class="guide-unavailable-detail">
        The documentation service is not running. The rest of Sentinel keeps working; start the
        <code>docs</code> service and reload the page to read the guide.
      </p>
    </section>
  </GuideSurface>
</template>

<script setup lang="ts">
/**
 * `GuideUnavailable` — what `/getting-started/…` shows when the guides can't be loaded:
 * the optional docs service is left out of this deployment, or is down. Its
 * heading takes focus on arrival, as the guide's title does; CLOSE and Escape
 * close it the same way.
 */
import { onMounted, ref } from 'vue'
import GuideHeader from './GuideHeader.vue'
import GuideSurface from './GuideSurface.vue'
import { useGuideReturn } from './useGuideReturn'

defineProps<{
  /** No footer below the page (SDR Manager-only mode). */
  pinned?: boolean
}>()

const { closeGuide } = useGuideReturn()
const headingRef = ref<HTMLElement | null>(null)

onMounted(() => headingRef.value?.focus())
</script>

<style scoped>
/* Settings' section heading, as the guide's title. */
.guide-unavailable-heading {
  margin: 24px 0 16px;
  font-family: var(--font-primary);
  font-size: var(--settings-text-heading);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ink-strong);
}

.guide-unavailable-heading:focus {
  outline: none;
}

.guide-unavailable-detail {
  max-width: 760px;
  margin: 0;
  font-family: var(--font-primary);
  font-size: var(--settings-text-body);
  line-height: 1.55;
  /* --ink-secondary, not --ink-muted: body text needs AA contrast. */
  color: var(--ink-secondary);
}
</style>
