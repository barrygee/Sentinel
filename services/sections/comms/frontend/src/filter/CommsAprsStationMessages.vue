<template>
  <CommsAprsProse>
    <BaseDataGrid title="MESSAGES" :columns="2" collapse-on-narrow>
      <BaseDataCell
        v-for="message in messages"
        :key="message.id"
        :label="messageHeading(message)"
        :value="message.text"
        wide
      />
    </BaseDataGrid>
  </CommsAprsProse>
</template>

<script setup lang="ts">
/**
 * CommsAprsStationMessages — the messages and bulletins a station sent or was
 * sent, inside its expanded FILTER row. Each is headed by its direction and
 * time ("TO G4XYZ-9 · 14:02 · ACKED"); the BULLETINS and MESSAGES groups of the
 * list carry the full detail of each one.
 */
import BaseDataGrid from '@sentinel/ui/base/BaseDataGrid.vue'
import BaseDataCell from '@sentinel/ui/base/BaseDataCell.vue'
import CommsAprsProse from './CommsAprsProse.vue'
import type { AprsMessage } from '../stores/comms'
import { messageRecipient } from './aprsMessageRows'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'

const props = defineProps<{
  /** The station whose messages these are. */
  callsign: string
  /** Its messages, newest first; the parent hides this when there are none. */
  messages: AprsMessage[]
}>()

/** "TO G4XYZ-9 · 14:02", "FROM M0ABC · 14:02", plus "ACKED" once acknowledged. */
function messageHeading(message: AprsMessage): string {
  const direction =
    message.sender === props.callsign ? `TO ${messageRecipient(message)}` : `FROM ${message.sender}`
  const parts = [direction, formatHeardTime(message.last_heard_ms)]
  if (message.acknowledged) parts.push('ACKED')
  return parts.join(' · ')
}
</script>
