<script setup lang="ts">
/**
 * The ON THE MAP section's "Clear all": a bin icon button, right-aligned under
 * the list, with a tooltip that opens to its left. One press arms it in place (no browser dialog),
 * the SDR Frequency Manager's remove pattern: ✓ takes every added satellite
 * off the map, ✕ cancels. Focus moves to ✕ when it arms, so a stray Enter
 * can't confirm, and back to the bin on cancel. Where focus goes after
 * confirming is the caller's call, since this control goes with the list.
 */
import { nextTick, ref } from 'vue'
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'

const props = defineProps<{
  /** How many added satellites a confirm would take off. */
  count: number
}>()

const emit = defineEmits<{
  /** The operator confirmed: take every added satellite off the map. */
  confirm: []
}>()

const armed = ref(false)
const binButton = ref<InstanceType<typeof BaseIconAction> | null>(null)
const cancelButton = ref<InstanceType<typeof BaseIconAction> | null>(null)

async function arm(): Promise<void> {
  armed.value = true
  await nextTick()
  cancelButton.value?.focus()
}

async function cancel(): Promise<void> {
  armed.value = false
  await nextTick()
  binButton.value?.focus()
}

function confirm(): void {
  armed.value = false
  emit('confirm')
}

const satellites = (): string => `${props.count} ${props.count === 1 ? 'satellite' : 'satellites'}`
</script>

<template>
  <div class="space-on-map-clear-all">
    <template v-if="armed">
      <span class="space-on-map-clear-all-question">Clear {{ satellites() }}?</span>
      <BaseIconAction
        class="space-on-map-clear-all-btn space-on-map-clear-all-btn--confirm"
        :accessible-name="`Confirm clear all ${satellites()} from map`"
        tooltip="Confirm clear all"
        tooltip-side="bottom"
        @click="confirm"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M2.5 7.5l3 3 6-7" />
        </svg>
      </BaseIconAction>
      <BaseIconAction
        ref="cancelButton"
        class="space-on-map-clear-all-btn space-on-map-clear-all-btn--cancel"
        accessible-name="Cancel clear all"
        tooltip="Cancel"
        tooltip-side="bottom"
        @click="cancel"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" />
        </svg>
      </BaseIconAction>
    </template>
    <BaseIconAction
      v-else
      ref="binButton"
      class="space-on-map-clear-all-btn"
      :accessible-name="`Clear all ${satellites()} from map`"
      tooltip="Clear all"
      tooltip-side="left"
      @click="arm"
    >
      <!-- The bin the SDR decode dock's Clear uses. -->
      <svg
        width="13"
        height="13"
        viewBox="0 0 14 14"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2 3.5h10" />
        <path d="M5.5 3.5V2.2a.7.7 0 0 1 .7-.7h1.6a.7.7 0 0 1 .7.7v1.3" />
        <path d="M3.2 3.5l.6 8.1a1 1 0 0 0 1 .9h4.4a1 1 0 0 0 1-.9l.6-8.1" />
        <path d="M6 6v4M8 6v4" />
      </svg>
    </BaseIconAction>
  </div>
</template>

<style scoped>
/* Right-aligned, its buttons in the same column as the rows' ✕. */
.space-on-map-clear-all {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  padding: 4px 16px 0 24px;
}

.space-on-map-clear-all-question {
  margin-right: 4px;
  font-family: var(--font-primary, 'Barlow', sans-serif);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--danger);
}

/* The decode dock's bin button and the Frequency Manager's ✓ / ✕ confirm
   (SdrDecodeDock.vue, SdrPanel.css): bare glyphs in a 24px target, which also
   anchors BaseIconAction's tooltip. */
.space-on-map-clear-all-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(var(--ink-rgb), 0.5);
  transition: color 0.15s;
}

.space-on-map-clear-all-btn:hover {
  color: rgba(var(--ink-rgb), 0.85);
}

.space-on-map-clear-all-btn--confirm,
.space-on-map-clear-all-btn--confirm:hover {
  color: var(--accent-text);
}

.space-on-map-clear-all-btn--cancel {
  color: rgba(var(--ink-rgb), 0.45);
}

.space-on-map-clear-all-btn--cancel:hover {
  color: rgba(var(--sev-error-rgb), 0.85);
}

@media (prefers-reduced-motion: reduce) {
  .space-on-map-clear-all-btn {
    transition: none;
  }
}
</style>
