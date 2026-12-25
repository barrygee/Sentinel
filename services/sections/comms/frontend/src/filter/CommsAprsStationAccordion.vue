<template>
  <CommsAprsDetails>
    <BaseDataGrid :title="identityTitle" :columns="3">
      <BaseDataCell :label="isStation ? 'CALLSIGN' : 'NAME'" :value="station.callsign" />
      <BaseDataCell label="SYMBOL">
        <!-- The icon itself, not its name: the same glyph the map draws, so
             the panel and the map agree at a glance. It carries the type as
             its accessible name, so nothing is lost by dropping the text. -->
        <AprsSymbol :symbol="station.symbol" />
      </BaseDataCell>
      <BaseDataCell label="TIME" :value="formatHeardTime(station.last_heard_ms)" />
      <BaseDataCell v-if="!isStation" label="PLACED BY" :value="station.owner ?? '—'" />
    </BaseDataGrid>
    <BaseDataGrid title="POSITION" :columns="3">
      <BaseDataCell label="LATITUDE" :value="station.latitude.toFixed(5)" />
      <BaseDataCell label="LONGITUDE" :value="station.longitude.toFixed(5)" />
      <BaseDataCell label="ALTITUDE" :value="formatAltitude(station.altitude) ?? '—'" />
    </BaseDataGrid>
    <!-- A weather station's course and speed are its wind (in WEATHER below),
         so a fixed weather station has no movement to show. -->
    <BaseDataGrid v-if="showMovement" title="MOVEMENT" :columns="2">
      <BaseDataCell label="COURSE" :value="formatCourse(station.course) ?? '—'" />
      <BaseDataCell label="SPEED" :value="formatSpeed(station.speed) ?? '—'" />
    </BaseDataGrid>
    <CommsAprsReportGrid
      v-if="station.weather"
      title="WEATHER"
      :cells="weatherCells(station.weather)"
      :reported-ms="station.weather_ms"
    />
    <CommsAprsReportGrid
      v-if="station.telemetry"
      :title="telemetryTitle"
      :cells="telemetryCells(station.telemetry)"
      :reported-ms="station.telemetry_ms"
    />
    <CommsAprsStationMessages
      v-if="stationMessages.length > 0"
      :callsign="station.callsign"
      :messages="stationMessages"
    />
    <CommsAprsProse>
      <CommsAprsStationRoute
        v-if="station.routes.length > 0"
        :station="station"
        :receiver="receiver"
      />
      <BaseDataGrid title="PACKET" :columns="2" collapse-on-narrow>
        <BaseDataCell label="PATH" :value="station.path ?? '—'" wide />
        <BaseDataCell label="COMMENT" :value="station.comment ?? '—'" wide />
      </BaseDataGrid>
      <CommsStationRawFrame :raw="station.raw" />
    </CommsAprsProse>
  </CommsAprsDetails>
</template>

<script setup lang="ts">
/**
 * CommsAprsStationAccordion — an expanded APRS row in the Comms FILTER pane: a
 * station, or an object/item a station placed. It shows every field the beacon
 * carried (not only those enabled for map labels) in STATION (or OBJECT/ITEM),
 * POSITION, MOVEMENT and PACKET grids, plus WEATHER and TELEMETRY when the
 * station sends them, the MESSAGES it sent or was sent and the ROUTE its latest
 * packet took, with the raw frame
 * folded away beneath.
 */
import { computed } from 'vue'
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import AprsSymbol from '@sentinel/ui/icons/AprsSymbol.vue'
import CommsStationRawFrame from './CommsStationRawFrame.vue'
import CommsAprsDetails from './CommsAprsDetails.vue'
import CommsAprsProse from './CommsAprsProse.vue'
import CommsAprsReportGrid from './CommsAprsReportGrid.vue'
import CommsAprsStationMessages from './CommsAprsStationMessages.vue'
import CommsAprsStationRoute from './CommsAprsStationRoute.vue'
import type { RoutePoint } from '../utils/aprsRoutes'
import { telemetryCells, weatherCells } from './aprsReportCells'
import { messagesForStation } from './aprsMessageRows'
import type { AprsMessage, AprsStation } from '../stores/comms'
import {
  entryKindLabel,
  formatAltitude,
  formatCourse,
  formatHeardTime,
  formatSpeed,
} from '../controls/aprs/AprsStationsControl'

const props = withDefaults(
  defineProps<{
    /** The heard station, object or item to show. */
    station: AprsStation
    /** Every message heard; the ones this station sent or was sent are listed. */
    messages?: AprsMessage[]
    /** Where APRS is received, for the station's distance; null when unknown. */
    receiver?: RoutePoint | null
  }>(),
  { messages: () => [], receiver: null },
)

const isStation = computed(() => props.station.kind === 'station')
const identityTitle = computed(() => entryKindLabel(props.station.kind))
const showMovement = computed(
  () => !props.station.weather || props.station.course !== null || props.station.speed !== null,
)
/** "TELEMETRY", or "TELEMETRY · BALLOON" when the station names its project. */
const telemetryTitle = computed(() =>
  props.station.telemetry?.title ? `TELEMETRY · ${props.station.telemetry.title}` : 'TELEMETRY',
)
// Objects are named, not callsigns, so they have no messages of their own.
const stationMessages = computed(() =>
  isStation.value ? messagesForStation(props.messages, props.station.callsign) : [],
)
</script>
