<template>
  <span class="mesh-route-path">
    <template v-if="route.meaning === 'ahead'">Still to come: </template>
    <template v-for="(stop, index) in route.stops" :key="index">
      <template v-if="index > 0"
        ><span aria-hidden="true"> → </span><MeshHiddenText> to </MeshHiddenText></template
      >
      <MeshRouteStopName :stop="stop" />
    </template>
  </span>
</template>

<script setup lang="ts">
/** A packet's way through the mesh on one line: `Alice → Hilltop ⚠ → Shed`. */
import type { MeshRoute } from '../api/meshTypes'
import MeshHiddenText from './MeshHiddenText.vue'
import MeshRouteStopName from './MeshRouteStopName.vue'

defineProps<{ route: MeshRoute }>()
</script>

<style scoped>
.mesh-route-path {
  overflow-wrap: anywhere;
}
</style>
