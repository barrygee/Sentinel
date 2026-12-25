<template>
  <ul class="mesh-layer-switches">
    <li class="mesh-layer-switch">
      <span aria-hidden="true">Links</span>
      <BaseToggleSwitch v-model="store.linksShown" accessible-name="Links" size="compact" />
    </li>
    <li class="mesh-layer-switch">
      <span aria-hidden="true">Uncertain hops</span>
      <BaseToggleSwitch
        v-model="store.uncertainHopsShown"
        accessible-name="Uncertain hops"
        size="compact"
      />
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
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-layer-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  font-size: 12px;
  color: var(--mesh-ink, #ffffff);
}
</style>
