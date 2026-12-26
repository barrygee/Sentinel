<template>
  <MeshDisclosureRow class="mesh-packet-row" :open="open" @toggle="emit('toggle')">
    <template #summary>
      <span class="mesh-packet-row-heading">
        <MeshSymbolIcon :symbol="MESH_PACKET_SYMBOLS[meshPacketKind(packet.type)]" />
        <span class="mesh-packet-row-type">{{ typeLabel }}</span>
        <span class="mesh-packet-row-time">{{ timeOfDay(packet.firstHeardAt) }}</span>
      </span>
      <span v-if="packet.message" class="mesh-packet-row-message">
        <strong v-if="packet.message.senderName">{{ packet.message.senderName }}: </strong
        >{{ packet.message.text }}
      </span>
      <MeshRoutePath class="mesh-packet-row-path" :route="packet.hearing.route" />
      <span class="mesh-packet-row-counts">
        {{ hopsLabel(packet.hearing) }} · heard by {{ packet.observationCount.toLocaleString() }}
      </span>
    </template>
    <slot />
  </MeshDisclosureRow>
</template>

<script setup lang="ts">
/** One packet in the log: what it is, what it says if readable, and the path it took. */
import { computed } from 'vue'
import type { MeshPacket } from '../api/meshTypes'
import { MESH_PACKET_SYMBOLS, MESH_PACKET_TYPE_LABELS, meshPacketKind } from '../map/meshSymbols'
import MeshDisclosureRow from './MeshDisclosureRow.vue'
import MeshRoutePath from './MeshRoutePath.vue'
import MeshSymbolIcon from './MeshSymbolIcon.vue'
import { hopsLabel, timeOfDay } from './packetText'

const props = defineProps<{ packet: MeshPacket; open: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

const typeLabel = computed(() => {
  const label = MESH_PACKET_TYPE_LABELS[props.packet.type]
  return props.packet.channelName ? `${label} · ${props.packet.channelName}` : label
})
</script>

<style scoped>
/* Four lines need a little more air than a title and its second line. */
.mesh-packet-row {
  --mesh-row-gap: 4px;
}

.mesh-packet-row-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.mesh-packet-row-type {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mesh-packet-row-time {
  flex: none;
  margin-left: auto;
  padding-left: 8px;
  font-size: 10px;
  font-weight: 400;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-packet-row-message {
  font-size: 13px;
  font-weight: 400;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.mesh-packet-row-message strong {
  font-weight: 600;
}

.mesh-packet-row-path {
  font-size: 13px;
  font-weight: 400;
  line-height: 1.45;
}

.mesh-packet-row-counts {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 400;
}
</style>
