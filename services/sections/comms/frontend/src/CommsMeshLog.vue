<template>
  <MeshLiveLog class="comms-mesh-theme" :api="commsMeshApi" :status="status" />
</template>

<script setup lang="ts">
/** The MeshCore package's live log in the COMMS FILTER pane, in Sentinel's theme colours. */
import MeshLiveLog from '@sentinel/meshcore/log/MeshLiveLog.vue'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import { commsMeshApi } from './composables/commsMesh'
import './commsMeshTheme.css'

defineProps<{
  /** The MeshCore sources' status, or null before the first read. */
  status: MeshStatus | null
}>()
</script>
