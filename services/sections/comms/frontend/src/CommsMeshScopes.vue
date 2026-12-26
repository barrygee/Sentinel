<template>
  <MeshScopes class="comms-mesh-theme" :api="commsMeshApi" />
</template>

<script setup lang="ts">
/** The MeshCore package's list of channel scopes in the COMMS FILTER pane, in Sentinel's theme colours. */
import MeshScopes from '@sentinel/meshcore/radio/MeshScopes.vue'
import { commsMeshApi } from './composables/commsMesh'
import './commsMeshTheme.css'
</script>
