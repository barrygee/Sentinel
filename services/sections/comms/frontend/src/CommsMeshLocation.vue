<template>
  <MeshRadioLocation class="comms-mesh-theme" :api="commsMeshApi" />
</template>

<script setup lang="ts">
/** The MeshCore package's radio location fields in the COMMS FILTER pane, in Sentinel's theme colours. */
import MeshRadioLocation from '@sentinel/meshcore/radio/MeshRadioLocation.vue'
import { commsMeshApi } from './composables/commsMesh'
import './commsMeshTheme.css'
</script>
