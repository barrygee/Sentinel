<template>
  <span ref="root" class="ba-armed-remove">
    <template v-if="armed">
      <BaseIconAction
        class="ba-armed-remove-btn ba-armed-remove-confirm"
        :accessible-name="`Confirm remove ${subject}`"
        tooltip="Confirm remove"
        :tooltip-side="tooltipSide"
        @click.stop="confirm"
        @keydown.esc.stop.prevent="cancel"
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
        class="ba-armed-remove-btn ba-armed-remove-cancel"
        :accessible-name="`Cancel remove ${subject}`"
        tooltip="Cancel"
        :tooltip-side="tooltipSide"
        @click.stop="cancel"
        @keydown.esc.stop.prevent="cancel"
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
      class="ba-armed-remove-btn ba-armed-remove-trigger"
      :accessible-name="`Remove ${subject}`"
      tooltip="Remove"
      :tooltip-side="tooltipSide"
      @click.stop="arm"
    >
      &#x2715;
    </BaseIconAction>
    <!-- Says what the swap of buttons means, which a screen reader would
         otherwise only hear as focus landing on a new button. -->
    <span class="ba-armed-remove-status" aria-live="polite">{{ statusMessage }}</span>
  </span>
</template>

<script setup lang="ts">
/**
 * `BaseArmedRemoveAction` — a list row's ✕ that takes two clicks to remove,
 * the SDR Frequency Manager's arm → confirm pattern: ✕ arms the row and is
 * replaced by a lime ✓ (remove) and a ✕ (cancel, red on hover). Removing is
 * never one stray click away, and there is no dialog.
 *
 * Focus follows the swap so a keyboard user keeps their place: arming moves
 * it to ✓, cancelling (✕, or Escape on either button) back to the ✕ it came
 * from. After `confirm` the row usually goes, so where focus lands next is
 * the caller's to decide.
 */
import { nextTick, ref } from 'vue'
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'

withDefaults(
  defineProps<{
    /** What is removed, for the buttons' accessible names: "Remove <subject>". */
    subject: string
    /** Which way the buttons' tooltips open (see `BaseIconAction`). */
    tooltipSide?: 'top' | 'bottom' | 'left'
  }>(),
  { tooltipSide: 'bottom' },
)

const emit = defineEmits<{
  /** The operator pressed ✓: remove it. */
  confirm: []
}>()

const root = ref<HTMLElement | null>(null)
const armed = ref(false)
const statusMessage = ref('')

async function focusButton(selector: string): Promise<void> {
  await nextTick()
  root.value?.querySelector<HTMLElement>(selector)?.focus()
}

async function arm(): Promise<void> {
  armed.value = true
  statusMessage.value = 'Confirm removal, or cancel'
  await focusButton('.ba-armed-remove-confirm')
}

async function cancel(): Promise<void> {
  armed.value = false
  statusMessage.value = 'Removal cancelled'
  await focusButton('.ba-armed-remove-trigger')
}

function confirm(): void {
  armed.value = false
  statusMessage.value = ''
  emit('confirm')
}
</script>

<style scoped>
.ba-armed-remove {
  display: inline-flex;
  align-items: center;
}

/* The SDR Frequency Manager's row ✕ (.sdr-freq-row-del in SdrPanel.css): a
   bare 12px glyph, dim until hovered, in a 24px target (WCAG 2.5.8) that is
   also the positioning context BaseIconAction's tooltip needs. */
.ba-armed-remove-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(var(--ink-rgb), 0.35);
  font-family: var(--font-primary);
  font-size: 12px;
  font-weight: 400;
  transition: color 0.2s;
}

.ba-armed-remove-btn:hover {
  color: rgba(var(--ink-rgb), 0.85);
}

.ba-armed-remove-btn:focus-visible {
  outline: 1px solid rgba(var(--accent-rgb), 0.4);
  outline-offset: -1px;
}

/* ✓ reads as a "go" lime; the cancelling ✕ stays neutral until hovered, then red. */
.ba-armed-remove-confirm,
.ba-armed-remove-confirm:hover {
  color: var(--accent-text);
}

.ba-armed-remove-cancel {
  color: rgba(var(--ink-rgb), 0.45);
}

.ba-armed-remove-cancel:hover {
  color: rgba(var(--sev-error-rgb), 0.85);
}

@media (prefers-reduced-motion: reduce) {
  .ba-armed-remove-btn {
    transition: none;
  }
}

/* Visually hidden, still read out. */
.ba-armed-remove-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
