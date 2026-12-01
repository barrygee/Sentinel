<script setup lang="ts">
/**
 * Adds a satellite to the map and globe, or takes it off: one action in a
 * satellite's accordion (FILTER and PASSES panes). The selected satellite is
 * always shown; this adds others beside it, up to `MAX_MAP_SATELLITES`. When
 * the list is full the button is disabled and its tooltip says so. The rail's
 * ON THE MAP panel lists what has been added.
 */
import { computed } from 'vue'
import BaseIconAction from '@sentinel/ui/base/BaseIconAction.vue'
import { MAX_MAP_SATELLITES, useSpaceStore } from './stores/space'

const props = defineProps<{
  noradId: string
  /** The display name the map and globe label it with. */
  name: string
}>()

const spaceStore = useSpaceStore()

const onMap = computed(() => spaceStore.isOnMap(props.noradId))
const listFull = computed(() => !onMap.value && spaceStore.mapSatelliteCount >= MAX_MAP_SATELLITES)
const label = computed(() => {
  if (onMap.value) return 'Remove from map'
  if (listFull.value) return `Map list is full (${MAX_MAP_SATELLITES} satellites)`
  return 'Add to map'
})

function toggle(): void {
  spaceStore.toggleMapSatellite(props.noradId, props.name)
}
</script>

<template>
  <BaseIconAction
    variant="accessory"
    :active="onMap"
    :disabled="listFull"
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
      <!-- A map pin with a plus: put this satellite on the map. -->
      <path
        d="M12 21.5 C12 21.5 19 13.8 19 9 A7 7 0 1 0 5 9 C5 13.8 12 21.5 12 21.5Z"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <path d="M12 6 V12 M9 9 H15" stroke="currentColor" stroke-width="1.6" />
    </svg>
  </BaseIconAction>
</template>
