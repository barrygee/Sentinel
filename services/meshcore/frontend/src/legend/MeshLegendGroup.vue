<template>
  <section :aria-labelledby="headingId">
    <h3 :id="headingId" class="mesh-legend-heading">{{ heading }}</h3>
    <ul class="mesh-legend-entries">
      <li v-for="entry in entries" :key="entry.label" class="mesh-legend-entry">
        <svg
          class="mesh-legend-symbol"
          :viewBox="`0 0 ${MESH_SHAPE_SIZE} ${MESH_SHAPE_SIZE}`"
          :style="{ backgroundColor: groundColour, color: entry.colour }"
          aria-hidden="true"
        >
          <path :d="entry.path" fill="currentColor" />
        </svg>
        {{ entry.label }}
      </li>
    </ul>
  </section>
</template>

<script lang="ts">
import type { MeshSymbol } from '../map/meshSymbols'

/** One symbol and what it stands for. */
export interface MeshLegendEntry extends MeshSymbol {
  colour: string
}
</script>

<script setup lang="ts">
/** One headed list of the legend. */
import { useId } from 'vue'
import { MESH_SHAPE_SIZE } from '../map/meshSymbols'

defineProps<{
  heading: string
  entries: MeshLegendEntry[]
  /** The map's own colour, put behind each symbol so it looks as it does there. */
  groundColour: string
}>()

const headingId = useId()
</script>

<style scoped>
.mesh-legend-heading {
  margin: 0 0 6px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-legend-entries {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mesh-legend-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--mesh-ink, #ffffff);
}

.mesh-legend-symbol {
  flex: none;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  padding: 3px;
}
</style>
