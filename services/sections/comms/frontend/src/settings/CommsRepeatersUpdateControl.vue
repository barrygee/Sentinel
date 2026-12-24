<script setup lang="ts">
/**
 * Settings › COMMS › Update Repeater List — says which list is in use and when
 * it was stored, and downloads the current one from ukrepeater.net once when
 * the operator presses UPDATE NOW. Nothing else in Sentinel fetches it.
 *
 * It acts at once rather than staging for APPLY CHANGES. When the list changes
 * it fires `sentinel:config-uploaded`, which is also what the JSON editor below
 * fires when it saves; this control answers either by re-reading the list into
 * the store, so the map, the FILTER pane and the summary here all follow.
 */
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { requestRepeaterUpdate } from '../services/repeatersApi'
import { useRepeatersStore } from '../stores/repeaters'

const repeatersStore = useRepeatersStore()

const updating = ref(false)
const resultMessage = ref('')
const updateFailed = ref(false)

/** "1,312 repeaters · updated 15 Dec 2026, 10:32", or that the built-in list is in use. */
const listSummary = computed(() => {
  if (!repeatersStore.loaded) return ''
  const count = countRepeaters(repeatersStore.stations.length)
  if (repeatersStore.source !== 'updated' || repeatersStore.fetchedAt === null) {
    return `${count} · built-in list`
  }
  const updatedAt = new Date(repeatersStore.fetchedAt).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return `${count} · updated ${updatedAt}`
})

function countRepeaters(count: number): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? 'repeater' : 'repeaters'}`
}

onMounted(() => void repeatersStore.load())
useDocumentEvent('sentinel:config-uploaded', () => void repeatersStore.reload())

async function updateNow(): Promise<void> {
  if (updating.value) return
  updating.value = true
  resultMessage.value = ''
  const result = await requestRepeaterUpdate()
  updating.value = false
  updateFailed.value = !result.ok
  if (!result.ok) {
    resultMessage.value = result.message
    return
  }
  resultMessage.value = `Downloaded ${countRepeaters(result.stationCount)}`
  document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
}
</script>

<template>
  <div class="repeaters-update">
    <p v-if="listSummary" class="repeaters-update-summary">{{ listSummary }}</p>
    <div class="repeaters-update-action">
      <!-- aria-disabled, not disabled: a disabled button would drop keyboard focus mid-update. -->
      <BaseButton variant="ghost" :aria-disabled="updating" @click="updateNow">
        {{ updating ? 'UPDATING…' : 'UPDATE NOW' }}
      </BaseButton>
      <!-- Always present, so a screen reader announces the result when it appears. -->
      <p
        class="repeaters-update-result"
        :class="{ 'repeaters-update-result--error': updateFailed }"
        role="status"
      >
        {{ resultMessage }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.repeaters-update {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.repeaters-update-action {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
}

.repeaters-update-summary,
.repeaters-update-result {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-small);
  /* Full ink: NIGHT WATCH's red leaves no contrast to spare for dimmer text. */
  color: var(--ink);
}

/* The red marks the error; the text stays in ink because no danger token
   reaches AA contrast as small text on the settings panel. */
.repeaters-update-result--error {
  padding-left: 10px;
  border-left: 3px solid var(--danger);
}
</style>
