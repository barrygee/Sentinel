<script setup lang="ts">
/**
 * Adds a satellite to the 3D globe, or takes it off: one action in a
 * satellite's accordion (FILTER and PASSES panes). The selected satellite is
 * always on the globe; this adds others beside it, up to
 * `MAX_GLOBE_SATELLITES`. When the globe is full the button is disabled and
 * says so.
 */
import { computed } from 'vue'
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'
import { MAX_GLOBE_SATELLITES, useSpaceStore } from './stores/space'

const props = defineProps<{
  noradId: string
  /** The display name the globe labels it with. */
  name: string
}>()

const spaceStore = useSpaceStore()

const onGlobe = computed(() => spaceStore.isOnGlobe(props.noradId))
const globeFull = computed(
  () => !onGlobe.value && Object.keys(spaceStore.globeSatellites).length >= MAX_GLOBE_SATELLITES,
)
const label = computed(() => {
  if (onGlobe.value) return 'Remove from 3D globe'
  if (globeFull.value) return `3D globe is full (${MAX_GLOBE_SATELLITES} satellites)`
  return 'Add to 3D globe'
})

function toggle(): void {
  spaceStore.toggleGlobeSatellite(props.noradId, props.name)
}
</script>

<template>
  <BaseIconAction
    variant="accessory"
    :active="onGlobe"
    :disabled="globeFull"
    :accessible-name="label"
    :tooltip="label"
    @click.stop="toggle"
  >
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" stroke-width="1.6" />
      <ellipse cx="12" cy="12" rx="3.2" ry="7.5" stroke="currentColor" stroke-width="1.2" />
      <path d="M4.5 12 H19.5" stroke="currentColor" stroke-width="1.2" />
    </svg>
  </BaseIconAction>
</template>
