<template>
  <div class="mesh-radio-picker">
    <p class="mesh-radio-chosen">
      {{ address ? `Chosen: ${name || address}` : 'None chosen yet' }}
    </p>
    <BaseButton
      ref="scanButton"
      type="button"
      variant="ghost"
      class="sdr-devices-btn"
      :disabled="scanning"
      @click="scan"
    >
      {{ scanning ? 'SCANNING…' : 'SCAN' }}
    </BaseButton>
    <ul v-if="radios.length > 0" class="mesh-radio-list" aria-label="Radios found">
      <li v-for="radio in radios" :key="radio.address">
        <BaseButton
          type="button"
          variant="ghost"
          class="mesh-radio-option"
          :active="radio.address === address"
          :aria-pressed="radio.address === address"
          @click="emit('choose', radio)"
        >
          <span class="mesh-radio-label">
            <span>{{ radio.name || radio.address }}</span>
            <span>{{ radio.rssi }} dBm</span>
          </span>
        </BaseButton>
      </li>
    </ul>
    <!-- Always there, so a screen reader announces what changes in it. -->
    <p class="mesh-radio-message" role="status">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * `MeshRadioPicker` — finds MeshCore companion radios over Bluetooth, from the
 * computer Sentinel runs on, and lets the operator choose one.
 */
import { onMounted, ref } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import { MeshApiError } from '@sentinel/meshcore/api/meshApi'
import type { NearbyRadio } from '@sentinel/meshcore/api/meshTypes'
import '@sentinel/shell-api/settings/styles/deviceList.css'

const props = defineProps<{
  /** The chosen radio's Bluetooth address, or "" for none. */
  address: string
  /** What the chosen radio calls itself. */
  name: string
  /** Looks for radios for a few seconds (`MeshApi.scanForRadios`). */
  scanForRadios: () => Promise<NearbyRadio[]>
}>()
const emit = defineEmits<{ choose: [radio: NearbyRadio] }>()

const radios = ref<NearbyRadio[]>([])
const scanning = ref(false)
const message = ref('')

const scanButton = ref<{ $el: HTMLElement } | null>(null)
onMounted(() => scanButton.value?.$el.focus())

async function scan(): Promise<void> {
  scanning.value = true
  message.value = 'Looking for radios near the computer Sentinel runs on…'
  try {
    radios.value = await props.scanForRadios()
    message.value =
      radios.value.length === 0
        ? 'No radio found. Check that it is on, nearby and not connected to a phone, then scan again.'
        : ''
  } catch (error) {
    radios.value = []
    const reason = error instanceof MeshApiError ? error.reason : null
    message.value = `Could not scan: ${reason ?? 'Sentinel did not answer'}.`
  } finally {
    scanning.value = false
  }
}
</script>

<style scoped>
.mesh-radio-picker {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  /* A set width, so a long message wraps here rather than pushing the picker under its caption. */
  width: 340px;
  max-width: 100%;
}
.mesh-radio-chosen,
.mesh-radio-message {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  color: var(--ink);
  overflow-wrap: anywhere;
}
.mesh-radio-message {
  font-size: var(--settings-text-small);
  color: var(--ink-secondary);
}
.mesh-radio-message:empty {
  display: none;
}
.mesh-radio-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mesh-radio-list .mesh-radio-option {
  width: 100%;
  min-height: 40px;
}
.mesh-radio-label {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  /* The settings page's uppercase buttons would change the radio's own name. */
  text-transform: none;
}
.mesh-radio-label > :first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Filled like the chosen option of the segmented controls beside it. */
.mesh-radio-list .mesh-radio-option[aria-pressed='true'],
.mesh-radio-list .mesh-radio-option[aria-pressed='true']:hover {
  background: var(--accent);
  color: var(--accent-ink);
}
</style>
