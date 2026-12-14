<template>
  <div class="settings-location-wrap sea-coverage-wrap">
    <BaseSegmentedSetting
      :model-value="coverageMode"
      :options="MODE_OPTIONS"
      accessible-name="Coverage area"
      @update:model-value="selectMode"
    />

    <p class="settings-location-status" aria-live="polite">{{ statusText }}</p>
    <p v-if="errorText" :id="errorId" class="settings-location-notice" role="alert">
      {{ errorText }}
    </p>

    <template v-if="coverageMode === 'custom'">
      <div class="settings-location-fields sea-coverage-fields">
        <BaseTextField
          v-for="edge in EDGES"
          :key="edge.key"
          v-model="drafts[edge.key]"
          density="settings"
          :label="edge.label"
          :invalid="errorText !== null"
          :described-by="errorText ? errorId : undefined"
          inputmode="decimal"
          spellcheck="false"
          @input="onInput"
        />
      </div>

      <div class="settings-location-actions sea-coverage-actions">
        <BaseButton variant="ghost" bordered :disabled="!viewportBbox" @click="useCurrentView">
          USE CURRENT MAP VIEW
        </BaseButton>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › SEA › Coverage Area — the area the Open Waters subscription asks
 * for.
 *
 * Open Waters caps the area per stream by tier (100 sq° anonymous, 400 sq°
 * with a free personal token) and refuses the whole world below its paid World
 * tier. So the default, stored as `null`, is AROUND MY LOCATION: the backend
 * builds a square on this machine's location as large as the tier allows. A
 * CUSTOM box is sent as typed; one over the tier's cap is refused here, before
 * Open Waters refuses it, using the cap the feed reported in its status.
 *
 * Edits are staged for APPLY CHANGES like the other Sea settings; the backend
 * re-subscribes within one watchdog tick of the write. Only a single box is
 * edited here — the setting itself allows several, for a config uploaded by
 * hand.
 */
import { ref, computed, onMounted, reactive, useId } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import * as seaApi from '../services/seaApi'
import { useSeaStore } from '../stores/sea'
import '@sentinel/shell-api/settings/styles/locationFields.css'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()
const seaStore = useSeaStore()

type CoverageMode = 'location' | 'custom'
const MODE_OPTIONS: ReadonlyArray<{ value: CoverageMode; label: string }> = [
  { value: 'location', label: 'AROUND MY LOCATION' },
  { value: 'custom', label: 'CUSTOM BOX' },
]

type EdgeKey = 'south' | 'west' | 'north' | 'east'
const EDGES: { key: EdgeKey; label: string }[] = [
  { key: 'south', label: 'SOUTH' },
  { key: 'west', label: 'WEST' },
  { key: 'north', label: 'NORTH' },
  { key: 'east', label: 'EAST' },
]

/**
 * The side of the default box, in degrees, before the feed has reported its
 * tier: the anonymous cap's √100. Mirrors the backend's own assumption.
 */
const UNKNOWN_TIER_BOX_SIDE_DEG = 10
/** The largest default box the backend builds, even on a tier with no area cap
 *  (`sea_ais_default_box_max_deg`): a local picture, not half the world. */
const LARGEST_DEFAULT_BOX_SIDE_DEG = 20

const coverageMode = ref<CoverageMode>('location')
const drafts = reactive<Record<EdgeKey, string>>({ south: '', west: '', north: '', east: '' })
const errorText = ref<string | null>(null)
const errorId = `sea-coverage-error-${useId()}`
const viewportBbox = computed(() => seaStore.viewportBbox)

/**
 * The tier's area cap in square degrees: a number, `null` for no cap, or
 * `undefined` while unknown (no welcome frame yet, or the feed is off grid).
 */
const areaCap = ref<number | null | undefined>(undefined)

/** The side of the box AROUND MY LOCATION asks for, as the backend sizes it. */
const locationBoxSide = computed(() => {
  if (areaCap.value === undefined) return UNKNOWN_TIER_BOX_SIDE_DEG
  if (areaCap.value === null) return LARGEST_DEFAULT_BOX_SIDE_DEG
  return Math.min(Math.sqrt(areaCap.value), LARGEST_DEFAULT_BOX_SIDE_DEG)
})

const statusText = computed(() => {
  if (coverageMode.value === 'location') {
    const side = formatDegrees(locationBoxSide.value)
    const box = `A ${side}°×${side}° box centred on this machine's location`
    return areaCap.value === undefined
      ? `${box}, until Open Waters reports your tier.`
      : `${box}, the largest your Open Waters tier allows.`
  }
  const parsed = parseDrafts()
  if (!parsed) return 'Decimal degrees. South and west first, then north and east.'
  const [south, west, north, east] = parsed
  const extent = `${formatLatitude(south)} – ${formatLatitude(north)}, ${formatLongitude(west)} – ${formatLongitude(east)}`
  const crossing = west > east ? ' · crosses the 180° meridian, so it is sent as two boxes' : ''
  return `${extent} · ${describeArea(boxArea(parsed))}${crossing}`
})

/** The box's area against the tier's cap, for the status line. */
function describeArea(area: number): string {
  const size = `${formatArea(area)} sq°`
  if (areaCap.value === undefined) return size
  if (areaCap.value === null) return `${size}, no cap on your tier`
  return `${size} of ${formatArea(areaCap.value)} sq° allowed`
}

function formatDegrees(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}
function formatArea(value: number): string {
  return value >= 10 ? Math.round(value).toLocaleString('en-GB') : value.toFixed(1)
}
function formatLatitude(value: number): string {
  return `${Math.abs(value).toFixed(1)}°${value < 0 ? 'S' : 'N'}`
}
function formatLongitude(value: number): string {
  return `${Math.abs(value).toFixed(1)}°${value < 0 ? 'W' : 'E'}`
}

/**
 * The box's area in square degrees, as Open Waters measures its cap. A box
 * whose west edge is east of its east edge crosses the antimeridian, so its
 * width wraps through 180°.
 */
function boxArea([south, west, north, east]: [number, number, number, number]): number {
  const width = west <= east ? east - west : east - west + 360
  return (north - south) * width
}

/** The four drafts as numbers, or null if any is blank or not a number. */
function parseDrafts(): [number, number, number, number] | null {
  if (EDGES.some((edge) => !drafts[edge.key].trim())) return null
  const values = EDGES.map((edge) => Number(drafts[edge.key].trim()))
  if (values.some((value) => !Number.isFinite(value))) return null
  return values as [number, number, number, number]
}

function validate(): string | null {
  const parsed = parseDrafts()
  if (!parsed) return 'All four edges are needed, in decimal degrees.'
  const [south, west, north, east] = parsed
  if (Math.abs(south) > 90 || Math.abs(north) > 90) return 'Latitudes must be between -90 and 90.'
  if (Math.abs(west) > 180 || Math.abs(east) > 180)
    return 'Longitudes must be between -180 and 180.'
  if (south > north) return 'South must not be north of north.'
  const area = boxArea(parsed)
  if (typeof areaCap.value === 'number' && area > areaCap.value) {
    return `This box is ${formatArea(area)} sq°, but your Open Waters tier allows ${formatArea(areaCap.value)} sq°. Make it smaller, choose Around my location, or add a token.`
  }
  return null
}

/**
 * Load the stored value — on open, and again on `sentinel:config-uploaded`, so
 * an edit to the config file (or another device's APPLY) shows here. A stored
 * box means CUSTOM BOX; anything else (`null`, the default) means AROUND MY
 * LOCATION.
 */
async function syncFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('sea')
  const box = readFirstBox(data?.aisBoundingBoxes)
  if (!box) {
    coverageMode.value = 'location'
    return
  }
  const [[south, west], [north, east]] = box
  coverageMode.value = 'custom'
  drafts.south = String(south)
  drafts.west = String(west)
  drafts.north = String(north)
  drafts.east = String(east)
}

/**
 * Read the tier's area cap from the feed status. Off grid there is no Open
 * Waters stream and so no cap to show.
 */
async function syncAreaCap(): Promise<void> {
  const feed = await seaApi.getFeedStatus()
  if (!feed || feed.mode === 'offgrid' || !feed.limits) {
    areaCap.value = undefined
    return
  }
  areaCap.value = feed.limits.area
  // A cap that arrives after the box was typed still has to be checked.
  if (coverageMode.value === 'custom' && parseDrafts()) errorText.value = validate()
}

onMounted(() => {
  void syncFromDb()
  void syncAreaCap()
})
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())
// A token applied with the panel changes the tier, so re-read the cap on reopen.
useDocumentEvent('settings-panel-closed', () => void syncAreaCap())

/** The first box of a stored `aisBoundingBoxes` value, or null if it is not
 *  two numeric corners — the value is user-editable config, so never trusted. */
function readFirstBox(value: unknown): [[number, number], [number, number]] | null {
  if (!Array.isArray(value) || !Array.isArray(value[0]) || value[0].length !== 2) return null
  const corners = value[0] as unknown[]
  const isCorner = (corner: unknown): corner is [number, number] =>
    Array.isArray(corner) &&
    corner.length === 2 &&
    corner.every((edge) => typeof edge === 'number' && Number.isFinite(edge))
  return isCorner(corners[0]) && isCorner(corners[1]) ? [corners[0], corners[1]] : null
}

function selectMode(mode: CoverageMode): void {
  coverageMode.value = mode
  if (mode === 'location') {
    errorText.value = null
    emit('stage', () => settingsApi.put('sea', 'aisBoundingBoxes', null))
    return
  }
  // Back to CUSTOM BOX: the box shown is the one that applies. With nothing
  // typed yet, nothing is staged and the stored value stands.
  if (parseDrafts()) onInput()
  else emit('stage', () => undefined)
}

/**
 * Stage the typed box, or — while it is invalid — nothing, so a box that was
 * valid a keystroke ago is not the one APPLY CHANGES writes.
 */
function onInput(): void {
  errorText.value = validate()
  const parsed = parseDrafts()
  if (errorText.value || !parsed) {
    emit('stage', () => undefined)
    return
  }
  const [south, west, north, east] = parsed
  emit('stage', () =>
    settingsApi.put('sea', 'aisBoundingBoxes', [
      [
        [south, west],
        [north, east],
      ],
    ]),
  )
}

function useCurrentView(): void {
  const bbox = viewportBbox.value
  /* v8 ignore start -- defensive: the button is disabled while there is no
     viewport, so this guard is never the path taken. */
  if (!bbox) return
  /* v8 ignore stop */
  const [south, west, north, east] = bbox
  drafts.south = south.toFixed(2)
  drafts.west = west.toFixed(2)
  drafts.north = north.toFixed(2)
  drafts.east = east.toFixed(2)
  onInput()
}
</script>

<style scoped>
/* The Settings gap between the mode, the summary, the edge fields and the buttons. */
.sea-coverage-wrap {
  gap: 16px;
}
.sea-coverage-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px 16px;
}
.sea-coverage-actions {
  display: flex;
  /* Left-aligned under the fields, unlike the shared right-aligned row. */
  justify-content: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
