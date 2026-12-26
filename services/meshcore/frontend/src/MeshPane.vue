<template>
  <section class="mesh-pane" :aria-labelledby="headingId">
    <h2 :id="headingId" ref="headingRef" class="mesh-pane-heading" tabindex="-1">{{ heading }}</h2>
    <slot />
  </section>
</template>

<script setup lang="ts">
/** A headed pane that fills the host's side panel and scrolls. */
import { ref, useId } from 'vue'

defineProps<{ heading: string }>()

const headingId = useId()
const headingRef = ref<HTMLElement | null>(null)

defineExpose({
  /** Move the keyboard to the heading, for when what it was on has gone. */
  focusHeading: () => headingRef.value?.focus(),
})
</script>

<style scoped>
.mesh-pane {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
  color: var(--mesh-ink, #ffffff);
}

.mesh-pane-heading {
  margin: 0;
  /* The end inset clears a host's own close button. */
  padding: 18px var(--mesh-header-end-inset, 24px) 14px 24px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-pane-heading:focus {
  outline: none;
}
</style>
