<template>
  <header class="guide-header">
    <span class="guide-header-title">
      <SectionIcon section-key="docs" class="guide-header-icon" />
      Getting started
    </span>
    <BaseButton variant="ghost" size="compact" @click="emit('close')">Close</BaseButton>
  </header>
</template>

<script setup lang="ts">
/**
 * `GuideHeader` — the guide page's top row: its name, and CLOSE, which goes
 * back to where the guide was opened from (Escape does the same).
 */
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import SectionIcon from '@/components/shared/SectionIcon.vue'

const emit = defineEmits<{ close: [] }>()
</script>

<style scoped>
.guide-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
}

.guide-header-title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-primary);
  font-size: var(--settings-text-small);
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ink);
}

.guide-header-icon {
  color: var(--accent-text-deep);
}
</style>
