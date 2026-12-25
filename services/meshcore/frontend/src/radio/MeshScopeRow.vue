<template>
  <li class="mesh-scope-row">
    <span class="mesh-scope-row-text">
      <span class="mesh-scope-row-name">{{ scope }}</span>
      <span class="mesh-scope-row-use">{{ use }}</span>
    </span>
    <!-- One in use can't be removed: its channel's messages would go somewhere else. -->
    <BaseArmedRemoveAction
      v-if="usedBy.length === 0"
      :subject="`scope ${scope}`"
      tooltip-side="left"
      @confirm="emit('remove')"
    />
  </li>
</template>

<script setup lang="ts">
/** One scope in the list, with the channels that use it. */
import { computed } from 'vue'
import BaseArmedRemoveAction from '@sentinel/ui/base/BaseArmedRemoveAction.vue'

const props = defineProps<{
  scope: string
  /** The names of the radio's channels limited to it. */
  usedBy: string[]
}>()
const emit = defineEmits<{ remove: [] }>()

const use = computed(() =>
  props.usedBy.length > 0 ? `Used by ${props.usedBy.join(', ')}` : 'Not used by a channel',
)
</script>

<style scoped>
.mesh-scope-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 13px 0;
}

.mesh-scope-row-text {
  display: grid;
  gap: 1px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.mesh-scope-row-name {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.mesh-scope-row-use {
  font-size: 10px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 400;
  letter-spacing: 0.08em;
}
</style>
