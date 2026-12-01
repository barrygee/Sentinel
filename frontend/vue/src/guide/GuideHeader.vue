<template>
  <header class="guide-header">
    <!-- The guide tabs: they name each guide, so the row needs no title. -->
    <slot />
    <div class="guide-header-tools">
      <SettingsThemeToggle />
      <BaseIconAction
        variant="row"
        class="guide-header-close"
        accessible-name="Close guide"
        @click="emit('close')"
      >
        <CloseIcon :size="14" />
      </BaseIconAction>
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * `GuideHeader` — the guide page's top row: the guide tabs (slotted), then
 * Settings' dark / light toggle (the guide shares Settings' palette) and the
 * app's × close button, which goes back to where the guide was opened from
 * (Escape does the same).
 */
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'
import CloseIcon from '@sentinel/ui/icons/CloseIcon.vue'
import SettingsThemeToggle from '@/components/shared/settings/SettingsThemeToggle.vue'

const emit = defineEmits<{ close: [] }>()
</script>

<style scoped>
.guide-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.guide-header-tools {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* The shared muted × (the row look), with a larger target for touch. */
.guide-header-close {
  width: 36px;
  height: 36px;
}
</style>
