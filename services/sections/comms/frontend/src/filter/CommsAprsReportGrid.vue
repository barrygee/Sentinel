<template>
  <BaseDataGrid :title="title" :columns="3">
    <BaseDataCell v-for="cell in cells" :key="cell.label" :label="cell.label" :value="cell.value" />
    <BaseDataCell
      v-if="reportedMs !== null"
      label="REPORTED"
      :value="formatHeardTime(reportedMs)"
    />
  </BaseDataGrid>
</template>

<script setup lang="ts">
/**
 * CommsAprsReportGrid — one report a station sent (its weather, its telemetry)
 * as a titled grid of readings, ending with when it was reported: a station
 * beacons its position and its reports separately, so the report's own time
 * says how fresh the readings are.
 */
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import type { ReportCell } from './aprsReportCells'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'

defineProps<{
  /** The grid's heading, e.g. "WEATHER". */
  title: string
  /** The readings, in display order. */
  cells: ReportCell[]
  /** When the report was heard (Unix ms), or null when unknown. */
  reportedMs: number | null
}>()
</script>
