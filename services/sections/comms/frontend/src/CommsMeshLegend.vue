<template>
  <MeshLegendPane class="comms-mesh-theme" :status="status" :ground="ground" />
</template>

<script setup lang="ts">
/** The MeshCore package's legend and status in the COMMS FILTER pane, in Sentinel's theme colours. */
import { computed } from 'vue'
import MeshLegendPane from '@sentinel/meshcore/legend/MeshLegendPane.vue'
import type { MeshStatus } from '@sentinel/meshcore/api/meshTypes'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import { meshGroundFor } from './composables/commsMesh'
import './commsMeshTheme.css'

defineProps<{
  /** The MeshCore sources' status, or null before the first read. */
  status: MeshStatus | null
}>()

const themeStore = useThemeStore()
const ground = computed(() => meshGroundFor(themeStore.mapTheme))
</script>
