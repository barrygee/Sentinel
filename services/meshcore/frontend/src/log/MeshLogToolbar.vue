<template>
  <div class="mesh-log-toolbar">
    <div class="mesh-log-windows" role="group" aria-label="Heard in the last">
      <MeshLogButton
        v-for="hours in MESH_LOG_WINDOWS"
        :key="hours"
        :aria-pressed="log.windowHours === hours"
        :aria-label="countLabel(hours, 'hour')"
        @click="log.setWindow(hours)"
      >
        {{ hours }}h
      </MeshLogButton>
    </div>
    <MeshLogButton class="mesh-log-pause" @click="log.isPaused ? log.resume() : log.pause()">
      {{ log.isPaused ? 'Resume' : 'Pause' }}
    </MeshLogButton>
  </div>
</template>

<script setup lang="ts">
/** How far back the log looks, and holding it (and the map) still. */
import { MESH_LOG_WINDOWS, useMeshLogStore } from '../stores/meshLogStore'
import MeshLogButton from './MeshLogButton.vue'
import { countLabel } from './packetText'

const log = useMeshLogStore()
</script>

<style scoped>
.mesh-log-toolbar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 24px 12px;
}

.mesh-log-windows {
  display: flex;
  gap: 6px;
}

.mesh-log-pause {
  min-width: 76px;
}
</style>
