<template>
  <li class="mesh-message" :class="{ 'mesh-message--own': message.direction === 'out' }">
    <span class="mesh-message-head">
      <span class="mesh-message-author">{{ author }}</span>
      <time :datetime="new Date(message.recordedAt).toISOString()">{{
        dateAndTime(message.recordedAt)
      }}</time>
    </span>
    <span class="mesh-message-text">{{ message.text }}</span>
    <span v-if="delivery" class="mesh-message-delivery">{{ delivery }}</span>
  </li>
</template>

<script setup lang="ts">
/** One message: who wrote it, when, and what became of it if it was sent from here. */
import { computed } from 'vue'
import type { MeshMessage } from '../api/meshTypes'
import { dateAndTime } from '../log/packetText'
import { deliveryLabel } from './conversations'

const props = defineProps<{ message: MeshMessage }>()

const author = computed(() =>
  props.message.direction === 'out' ? 'You' : (props.message.senderName ?? 'Unknown sender'),
)
const delivery = computed(() => deliveryLabel(props.message))
</script>

<style scoped>
.mesh-message {
  display: grid;
  align-self: flex-start;
  gap: 4px;
  max-width: 92%;
  padding: 8px 12px;
  background: var(--mesh-control-bg, rgb(255 255 255 / 6%));
  font-size: 13px;
  line-height: 1.45;
}

.mesh-message--own {
  align-self: flex-end;
  background: var(--mesh-selected-bg, rgb(255 255 255 / 20%));
}

.mesh-message-head {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  justify-content: space-between;
}

.mesh-message-author {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.mesh-message-head time,
.mesh-message-delivery {
  font-size: 10px;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
  font-weight: 400;
  letter-spacing: 0.08em;
}

.mesh-message-text {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
