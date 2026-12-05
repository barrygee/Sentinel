<template>
  <LandAprsDetails>
    <BaseDataGrid :title="bulletin ? 'BULLETIN' : 'MESSAGE'" :columns="3">
      <BaseDataCell label="FROM" :value="message.sender" />
      <BaseDataCell label="TO" :value="messageRecipient(message)" />
      <BaseDataCell label="TIME" :value="formatHeardTime(message.last_heard_ms)" />
      <BaseDataCell v-if="!bulletin" label="NUMBER" :value="message.message_id ?? '—'" />
      <BaseDataCell
        v-if="!bulletin"
        label="DELIVERED"
        :value="message.acknowledged ? 'ACKED' : '—'"
      />
      <BaseDataCell label="FIRST HEARD" :value="formatHeardTime(message.first_heard_ms)" />
    </BaseDataGrid>
    <LandAprsProse>
      <BaseDataGrid title="PACKET" :columns="2" collapse-on-narrow>
        <BaseDataCell label="TEXT" :value="message.text" wide />
        <BaseDataCell label="PATH" :value="message.path ?? '—'" wide />
      </BaseDataGrid>
      <LandStationRawFrame :raw="message.raw" />
    </LandAprsProse>
  </LandAprsDetails>
</template>

<script setup lang="ts">
/**
 * LandAprsMessageDetails — an expanded row of the FILTER pane's BULLETINS or
 * MESSAGES group: who sent it to whom and when, its text, and the raw frame.
 * Read-only: Sentinel only receives, so there is nothing to reply with.
 *
 * Framed like the station accordion, so a message reads exactly like a
 * station's packet fields.
 */
import { computed } from 'vue'
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import LandStationRawFrame from './LandStationRawFrame.vue'
import LandAprsDetails from './LandAprsDetails.vue'
import LandAprsProse from './LandAprsProse.vue'
import type { AprsMessage } from '../stores/land'
import { isBulletin, messageRecipient } from './aprsMessageRows'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'

const props = defineProps<{
  /** The message or bulletin to show. */
  message: AprsMessage
}>()

const bulletin = computed(() => isBulletin(props.message))
</script>
