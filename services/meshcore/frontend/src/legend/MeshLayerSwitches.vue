<template>
  <ul class="mesh-layer-switches">
    <li class="mesh-layer-switch">
      <span aria-hidden="true">Links</span>
      <BaseToggleSwitch v-model="store.linksShown" accessible-name="Links" />
    </li>
    <li class="mesh-layer-switch">
      <span aria-hidden="true">Uncertain hops</span>
      <BaseToggleSwitch v-model="store.uncertainHopsShown" accessible-name="Uncertain hops" />
    </li>
  </ul>
</template>

<script setup lang="ts">
/** Switches for what the mesh map draws besides nodes and certain hops. */
import BaseToggleSwitch from '@sentinel/ui/base/BaseToggleSwitch.vue'
import { useMeshStore } from '../stores/meshStore'

const store = useMeshStore()
</script>

<style scoped>
.mesh-layer-switches {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-layer-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 25px;
  font-size: 13px;
  color: var(--mesh-ink, #ffffff);
}
</style>
