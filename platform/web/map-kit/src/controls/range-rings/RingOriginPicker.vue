<template>
  <div class="ring-origin-picker">
    <p v-if="notice" class="ring-origin-picker-notice" role="status">{{ notice }}</p>

    <LocationChoiceGroup
      class="ring-origin-picker-group"
      :choices="choices"
      group-label="Centre range rings on"
      @select="pick"
    />

    <p class="sr-only" role="status">{{ announcement }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * Choosing what the range rings are centred on: this machine's own position
 * (`<name> (This machine)`) or one of the other SDR host sites. The list comes
 * from `useLocationChoices` and the radio group from `LocationChoiceGroup`,
 * both shared with Land's APRS-IS centre; this picker adds what is particular
 * to the rings — the stored origin, its notice and the announcement.
 *
 * Rendered by the Settings row (`RangeRingOriginControl`), the one place the
 * origin is chosen.
 */
import { ref } from 'vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useRangeRingOrigin } from '@sentinel/map-kit/composables/useRangeRingOrigin'
import {
  useLocationChoices,
  type LocationChoice,
} from '@sentinel/map-kit/composables/useLocationChoices'
import LocationChoiceGroup from '@sentinel/map-kit/controls/location-choice/LocationChoiceGroup.vue'

const appStore = useAppStore()
const { location: userLocation } = useUserLocation()
const {
  setting,
  notice,
  clearNotice,
  persistOriginToConfig,
  selectUserOrigin,
  selectSdrManagerOrigin,
} = useRangeRingOrigin()

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const announcement = ref('')
const choices = useLocationChoices(setting, userLocation)

/** Queue the config-database write for APPLY CHANGES. */
function stageWrite(): void {
  emit('stage', () => persistOriginToConfig())
}

/** The non-visual equivalent of the label the rings gain on the map. */
function announce(what: string): void {
  announcement.value = `Range rings centred on ${what}.`
}

function pick(choice: LocationChoice): void {
  clearNotice()
  if (choice.sdrManagerHostId === null) {
    selectUserOrigin()
    announce(appStore.thisMachineLabel)
  } else {
    selectSdrManagerOrigin(choice.sdrManagerHostId)
    announce(choice.name)
  }
  stageWrite()
}
</script>

<style scoped>
.ring-origin-picker {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.ring-origin-picker-notice {
  margin: 0 0 8px;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.45;
  color: #8a5a00;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
