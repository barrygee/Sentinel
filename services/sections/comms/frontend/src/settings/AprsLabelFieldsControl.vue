<template>
  <div class="aprs-label-fields">
    <div
      v-for="group in APRS_LABEL_FIELD_GROUPS"
      :key="group.key"
      role="group"
      :aria-label="`${group.label} label fields`"
    >
      <LabelFieldsTable
        :columns="COLUMNS"
        :rows="group.rows"
        :field-header="group.label"
        :is-checked="isChecked"
        @toggle="onToggle"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings control for which data fields appear on APRS station map labels.
 *
 * The Comms counterpart of AdsbTagFieldsControl: same shared table, but a single
 * column (APRS has no civil/military split), one table per entry type
 * (`APRS_LABEL_FIELD_GROUPS`): position fields every entry carries, then the
 * weather, object/item and telemetry fields only those entries have. The live
 * map picks changes up by watching the store, so no DOM event bridge is needed.
 */
import { ref, onMounted } from 'vue'
import LabelFieldsTable, { type LabelFieldColumn } from '@sentinel/ui/base/LabelFieldsTable.vue'
import { APRS_LABEL_FIELD_GROUPS } from '../constants/aprsLabelFieldGroups'
import { useCommsStore, type AprsLabelFieldMap } from '../stores/comms'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'

const commsStore = useCommsStore()
const emit = defineEmits<{ stage: [fn: () => void] }>()

const fields = ref<AprsLabelFieldMap>({ ...commsStore.aprsLabelFields })

const COLUMNS: LabelFieldColumn[] = [{ key: 'show', label: 'Show' }]

/**
 * Adopt the backend's stored choice, so the panel reflects what other devices
 * (or a hand edit of the config file) set rather than this browser's last
 * local edit. Runs on open and again on `sentinel:config-uploaded`.
 */
async function syncFieldsFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('comms')
  const remote = data?.labelDataPoints as Partial<AprsLabelFieldMap> | undefined
  if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
    fields.value = { ...commsStore.aprsLabelFields, ...remote }
    commsStore.setAprsLabelFields({ ...fields.value })
  }
}
onMounted(syncFieldsFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFieldsFromDb())

function isChecked(_column: string, key: string): boolean {
  return fields.value[key as keyof AprsLabelFieldMap]
}

function onToggle(_column: string, key: string): void {
  const field = key as keyof AprsLabelFieldMap
  fields.value = { ...fields.value, [field]: !fields.value[field] }
  commsStore.setAprsLabelFields({ ...fields.value })
  // Returned, so APPLY waits for the save before it re-reads every setting.
  emit('stage', () => settingsApi.put('comms', 'labelDataPoints', { ...fields.value }))
}
</script>

<style scoped>
.aprs-label-fields {
  display: flex;
  flex-direction: column;
  /* Room between the per-type tables, so each reads as its own block. */
  gap: 32px;
}
</style>
