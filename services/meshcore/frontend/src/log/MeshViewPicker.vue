<template>
  <div class="mesh-view-picker">
    <BaseAccordionSection v-model:expanded="expanded" :title="title" :body-id="bodyId">
      <div class="mesh-view-picker-views" role="group" aria-label="List">
        <MeshLogButton
          v-for="(label, choice) in MESH_LOG_VIEW_LABELS"
          :key="choice"
          :aria-pressed="view === choice"
          @click="view = choice"
        >
          {{ label }}
        </MeshLogButton>
      </div>
    </BaseAccordionSection>
  </div>
</template>

<script lang="ts">
/** The lists the live log can show. */
export type MeshLogView = 'packets' | 'nodes' | 'messages'

const MESH_LOG_VIEW_LABELS: Record<MeshLogView, string> = {
  packets: 'Packets',
  nodes: 'Nodes',
  messages: 'Messages',
}
</script>

<script setup lang="ts">
/** Chooses which list the live log shows. Folded away until wanted, with the choice in its title. */
import { computed, ref, useId } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import MeshLogButton from './MeshLogButton.vue'

const view = defineModel<MeshLogView>({ required: true })

const expanded = ref(false)
const bodyId = useId()
const title = computed(() => `Mesh traffic (${MESH_LOG_VIEW_LABELS[view.value]})`)
</script>

<style scoped>
.mesh-view-picker {
  flex: none;
  /* As far below the search as the first row of any other pane. */
  padding-top: 9px;
}

.mesh-view-picker-views {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 24px 16px;
}
</style>
