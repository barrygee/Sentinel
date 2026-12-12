<template>
  <div class="overhead-alerts">
    <p v-if="locations.length === 0" class="overhead-alerts-empty">
      No location to watch yet — set your location, or register an SDR host.
    </p>

    <div
      v-for="location in locations"
      :key="location.id"
      class="overhead-alerts-location"
      :class="{ 'overhead-alerts-location--user': location.isUser }"
    >
      <p class="overhead-alerts-heading">
        <span class="overhead-alerts-name">
          {{ location.isUser ? location.name : `SDR host: ${location.label}` }}
        </span>
        <span class="overhead-alerts-coords">
          ({{ formatLatitude(location.lat) }} {{ formatLongitude(location.lon) }})
        </span>
      </p>

      <div class="overhead-alerts-controls">
        <span class="overhead-alerts-toggle">
          <span class="overhead-alerts-toggle-label">Civil</span>
          <BaseToggleSwitch
            :model-value="location.civil"
            :accessible-name="`Civil aircraft alerts for ${placeName(location)}`"
            @update:model-value="setFlag(location.id, 'civil', $event)"
          />
        </span>
        <span class="overhead-alerts-toggle">
          <span class="overhead-alerts-toggle-label">Military</span>
          <BaseToggleSwitch
            :model-value="location.mil"
            :accessible-name="`Military aircraft alerts for ${placeName(location)}`"
            @update:model-value="setFlag(location.id, 'mil', $event)"
          />
        </span>
        <label class="overhead-alerts-radius">
          <span class="overhead-alerts-radius-label">Radius</span>
          <input
            class="overhead-alerts-radius-input"
            type="text"
            inputmode="numeric"
            spellcheck="false"
            :value="radiusDraft(location)"
            :aria-label="`Alert radius for ${placeName(location)}, nautical miles`"
            @input="onRadiusInput(location.id, $event)"
            @blur="onRadiusBlur(location.id)"
          />
          <span class="overhead-alerts-radius-unit">NM</span>
        </label>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings > AIR > Overhead Aircraft Alerts — one row per place that can have
 * something overhead it.
 *
 * Replaces the single app-wide toggle pair and radius: an SDR host watches its own
 * patch of sky, so which aircraft count and how far out are questions per
 * receiver. The operator's own position leads the list; each SDR host follows.
 *
 * The radius is held as typed text while it is being edited — clearing the field
 * to retype it would otherwise be read as "0" and rejected mid-keystroke — and
 * committed on blur.
 *
 * Follows the panel's "mirror now, stage the write for APPLY" lifecycle: a
 * change reaches the store at once, so the map draws its zone immediately, and
 * the config-database write is staged so APPLY CHANGES reports what it did
 * rather than "NO CHANGES".
 */
import { onMounted, ref } from 'vue'
import { useAirStore } from '../stores/air'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import {
  useOverheadAlertZones,
  type OverheadAlertLocation,
} from '../composables/useOverheadAlertZones'
import { formatLatitude, formatLongitude } from '@sentinel/map-kit/utils/locationUtils'
import BaseToggleSwitch from '@sentinel/ui/base/BaseToggleSwitch.vue'

const airStore = useAirStore()
const { locations } = useOverheadAlertZones()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

onMounted(() => void airStore.loadOverheadAlertsFromConfig())
// Re-read after a config-file edit, so a hand-edited alert list shows here.
useDocumentEvent('sentinel:config-uploaded', () => void airStore.loadOverheadAlertsFromConfig())

/** Queue the config-database write for APPLY CHANGES. */
function stageWrite(): void {
  emit('stage', () => settingsApi.put('air', 'overheadAlerts', airStore.overheadAlerts))
}

/** In-flight radius text, keyed by location id; absent once committed. */
const radiusDrafts = ref<Record<string, string>>({})

/** How the row is named in an accessible label: this machine by name, a host by its label. */
function placeName(location: OverheadAlertLocation): string {
  return location.isUser ? location.name : location.label
}

function radiusDraft(location: OverheadAlertLocation): string {
  return radiusDrafts.value[location.id] ?? String(location.radiusNm)
}

function setFlag(locationId: string, flag: 'civil' | 'mil', value: boolean): void {
  airStore.setOverheadAlert(locationId, { [flag]: value })
  stageWrite()
}

function onRadiusInput(locationId: string, event: Event): void {
  radiusDrafts.value = {
    ...radiusDrafts.value,
    [locationId]: (event.target as HTMLInputElement).value,
  }
}

/** Commit a typed radius, or fall back to the stored one if it is not a number. */
function onRadiusBlur(locationId: string): void {
  const draft = radiusDrafts.value[locationId]
  if (draft !== undefined) {
    const parsed = Number(draft.trim())
    // setOverheadAlert rejects a non-positive radius, so a nonsense entry simply
    // leaves the stored value in place — and dropping the draft shows it again.
    if (Number.isFinite(parsed)) {
      airStore.setOverheadAlert(locationId, { radiusNm: parsed })
      stageWrite()
    }
  }
  const next = { ...radiusDrafts.value }
  delete next[locationId]
  radiusDrafts.value = next
}
</script>

<style scoped>
.overhead-alerts {
  display: flex;
  flex-direction: column;
  gap: 32px;
  /* Set the first location apart from the section's description, so the list
     reads as the setting rather than as a continuation of the sentence. */
  padding-top: 16px;
}

.overhead-alerts-empty {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-body);
  color: var(--ink-secondary);
}

.overhead-alerts-location {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 4px;
}

/* Name and coordinates on one line: the coordinates say *which* place this is,
   so they belong beside the name rather than under it. */
.overhead-alerts-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin: 0;
}

.overhead-alerts-name {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(var(--ink-rgb), 0.92);
}

.overhead-alerts-coords {
  margin: 0;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  color: var(--ink-secondary);
  font-variant-numeric: tabular-nums;
}

.overhead-alerts-controls {
  display: flex;
  align-items: center;
  gap: 28px;
  flex-wrap: wrap;
  padding-top: 12px;
}

.overhead-alerts-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
}

.overhead-alerts-toggle-label {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--ink-secondary);
  text-transform: uppercase;
  user-select: none;
}

.overhead-alerts-radius {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.overhead-alerts-radius-label {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--ink-secondary);
  text-transform: uppercase;
  user-select: none;
}

/* Sized to a two- or three-digit distance, and underlined like every other
   typed value in this panel (BaseTextField's `settings` density). */
.overhead-alerts-radius-input {
  width: 56px;
  background: none;
  border: none;
  border-radius: 0;
  padding: 4px 0 6px;
  color: rgba(var(--ink-rgb), 0.92);
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-value);
  font-variant-numeric: tabular-nums;
  box-shadow: inset 0 -1px 0 var(--settings-field-line, rgba(var(--ink-rgb), 0.12));
  transition: box-shadow 0.15s;
  outline: none;
  caret-color: var(--ink-strong);
}
.overhead-alerts-radius-input:focus {
  box-shadow: inset 0 -2px 0 var(--color-accent);
}

.overhead-alerts-radius-unit {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-small);
  color: var(--ink-secondary);
}
</style>
