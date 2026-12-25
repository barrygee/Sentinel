<template>
  <div class="mesh-log-filters">
    <BaseAccordionSection v-model:expanded="expanded" :title="title" :body-id="bodyId">
      <div class="mesh-log-filters-body">
        <MeshNodePicker
          v-for="{ filter, label } in NODE_FILTERS"
          :key="filter"
          :label="label"
          :model-value="log.nodeFilters[filter]"
          @update:model-value="log.filterByNode(filter, $event)"
        />
        <MeshKindFilter />
        <MeshLogButton v-if="log.activeFilterCount > 0" @click="log.clearFilters">
          Clear filters
        </MeshLogButton>
      </div>
    </BaseAccordionSection>
  </div>
</template>

<script setup lang="ts">
/** The filters, folded away until wanted. They narrow the log and the map's live packets. */
import { computed, ref, useId } from 'vue'
import BaseAccordionSection from '@sentinel/ui/base/BaseAccordionSection.vue'
import { useMeshLogStore, type MeshNodeFilter } from '../stores/meshLogStore'
import MeshKindFilter from './MeshKindFilter.vue'
import MeshLogButton from './MeshLogButton.vue'
import MeshNodePicker from './MeshNodePicker.vue'

const NODE_FILTERS: readonly { filter: MeshNodeFilter; label: string }[] = [
  { filter: 'sender', label: 'Sender' },
  { filter: 'via', label: 'Via' },
  { filter: 'receiver', label: 'Receiver' },
]

const log = useMeshLogStore()
const expanded = ref(false)
const bodyId = useId()
const title = computed(() =>
  log.activeFilterCount > 0 ? `Packet filters (${log.activeFilterCount} on)` : 'Packet filters',
)
</script>

<style scoped>
.mesh-log-filters {
  flex: none;
}

.mesh-log-filters-body {
  display: grid;
  gap: 14px;
  justify-items: stretch;
  padding: 8px 24px 24px;
}
</style>
