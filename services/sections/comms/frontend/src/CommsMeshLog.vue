<template>
  <MeshLiveLog class="comms-mesh-theme" :api="commsMeshApi" :status="status" :ground="ground" />
</template>

<script setup lang="ts">
/** The MeshCore package's live log in the COMMS FILTER pane, in Sentinel's theme colours. */
import { computed } from 'vue'
import MeshLiveLog from '@sentinel/meshcore/log/MeshLiveLog.vue'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { commsMeshApi, meshGroundFor } from './composables/commsMesh'
import './commsMeshTheme.css'

defineProps<{
  /** The MeshCore sources' status, or null before the first read. */
  status: MeshStatus | null
}>()

const themeStore = useThemeStore()
const ground = computed(() => meshGroundFor(themeStore.mapTheme))
</script>
