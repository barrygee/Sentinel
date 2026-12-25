<template>
  <MeshRadioPane v-slot="{ read }" :api="api" heading="RADIO LOCATION">
    <MeshPaneNote v-if="radio === null">The companion radio isn’t connected.</MeshPaneNote>
    <form v-else class="mesh-radio-location" @submit.prevent="save(read)">
      <MeshPaneNote>
        Where {{ radio.name }} is, in degrees. South and west are negative. The radio keeps it, and
        the map shows it there.
        {{ sharing }}
      </MeshPaneNote>
      <BaseTextField
        v-model="latitudeText"
        label="Latitude"
        placeholder="e.g. 54.9783"
        :inputmode="COORDINATE_KEYBOARD"
        autocomplete="off"
        :error="latitudeError"
      />
      <BaseTextField
        v-model="longitudeText"
        label="Longitude"
        placeholder="e.g. -1.6178"
        :inputmode="COORDINATE_KEYBOARD"
        autocomplete="off"
        :error="longitudeError"
      />
      <MeshPaneNote v-if="changeError" error role="alert">{{ changeError }}</MeshPaneNote>
      <div class="mesh-radio-location-actions">
        <MeshLogButton type="submit" :disabled="!canSave">Save</MeshLogButton>
        <MeshLogButton v-if="radio.location" :disabled="isSaving" @click="remove(read)">
          Remove location
        </MeshLogButton>
      </div>
      <MeshPaneNote role="status">{{ outcome }}</MeshPaneNote>
    </form>
  </MeshRadioPane>
</template>

<script setup lang="ts">
/** The companion radio's own latitude and longitude. */
import { computed, ref, watch } from 'vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshPosition } from '../api/meshTypes'
import { useRadioChange } from '../composables/useRadioChange'
import MeshLogButton from '../log/MeshLogButton.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'
import MeshPaneNote from './MeshPaneNote.vue'
import MeshRadioPane from './MeshRadioPane.vue'
import { coordinateText, parseCoordinate } from './radioLocation'

const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180
// Not "decimal": an iPhone's decimal keyboard has no minus sign.
const COORDINATE_KEYBOARD = 'text'

const props = defineProps<{
  api: Pick<MeshApi, 'listMessages' | 'getSending' | 'signInToSend' | 'setRadioLocation'>
}>()

const store = useMeshMessagesStore()
const latitudeText = ref('')
const longitudeText = ref('')
const outcome = ref('')
const { isSaving, changeError, change } = useRadioChange()

const radio = computed(() => store.sending?.radio ?? null)
const sharing = computed(() =>
  radio.value?.sharesLocation
    ? 'It includes its location when it announces itself, so others can see it.'
    : 'It is set not to share its location when it announces itself.',
)
const latitude = computed(() => parseCoordinate(latitudeText.value, MAX_LATITUDE))
const longitude = computed(() => parseCoordinate(longitudeText.value, MAX_LONGITUDE))
const latitudeError = computed(() =>
  latitudeText.value.trim() !== '' && latitude.value === null
    ? 'Enter a number from -90 to 90.'
    : '',
)
const longitudeError = computed(() =>
  longitudeText.value.trim() !== '' && longitude.value === null
    ? 'Enter a number from -180 to 180.'
    : '',
)
/** What pressing Save would store, or null while it can't be. */
const entered = computed<MeshPosition | null>(() =>
  latitude.value !== null && longitude.value !== null
    ? { latitude: latitude.value, longitude: longitude.value }
    : null,
)
const canSave = computed(() => entered.value !== null && !isSaving.value)

// Only when the radio's own location changes: the regular reads must leave what is being typed.
watch(
  [() => radio.value?.location?.latitude, () => radio.value?.location?.longitude],
  ([radioLatitude, radioLongitude]) => {
    latitudeText.value = radioLatitude === undefined ? '' : coordinateText(radioLatitude)
    longitudeText.value = radioLongitude === undefined ? '' : coordinateText(radioLongitude)
  },
  { immediate: true },
)

async function changeLocation(
  location: MeshPosition | null,
  read: () => Promise<void>,
): Promise<void> {
  outcome.value = ''
  if (
    await change(() => props.api.setRadioLocation(location), 'The location could not be saved.')
  ) {
    await read()
    outcome.value = location ? 'Saved on the radio.' : 'Removed from the radio.'
  }
}

async function save(read: () => Promise<void>): Promise<void> {
  if (canSave.value) await changeLocation(entered.value, read)
}

const remove = (read: () => Promise<void>): Promise<void> => changeLocation(null, read)
</script>

<style scoped>
.mesh-radio-location {
  display: grid;
  gap: 16px;
}

.mesh-radio-location-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
