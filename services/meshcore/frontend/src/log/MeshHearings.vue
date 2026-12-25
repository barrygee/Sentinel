<template>
  <MeshDetailSection :heading="`Heard by ${detail.hearings.length.toLocaleString()}`">
    <ol class="mesh-hearings">
      <MeshHearingEntry
        v-for="(hearing, index) in listed"
        :key="index"
        :hearing="hearing"
        :first-heard-at="detail.firstHeardAt"
      />
    </ol>
    <MeshLogButton v-if="listed.length < detail.hearings.length" @click="showsAll = true">
      Show all {{ detail.hearings.length.toLocaleString() }}
    </MeshLogButton>
  </MeshDetailSection>
</template>

<script setup lang="ts">
/** Every observer that heard a packet, the first first; the rest on request. */
import { computed, ref } from 'vue'
import type { MeshPacketDetail } from '../api/meshTypes'
import MeshDetailSection from './MeshDetailSection.vue'
import MeshHearingEntry from './MeshHearingEntry.vue'
import MeshLogButton from './MeshLogButton.vue'

const HEARINGS_AT_FIRST = 5

const props = defineProps<{ detail: MeshPacketDetail }>()

const showsAll = ref(false)
const listed = computed(() =>
  showsAll.value ? props.detail.hearings : props.detail.hearings.slice(0, HEARINGS_AT_FIRST),
)
</script>

<style scoped>
.mesh-hearings {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
