<template>
  <div class="oma-shell">
    <!-- Only while Settings is open: the panel stays mounted (hidden) on every
         section page, and a hidden MapLibre map still costs a WebGL context, a
         style load and its tiles beside the section's own map. Its selection and
         region outlines come from the store, so reopening redraws them. -->
    <OfflineAreaMap
      v-if="settingsStore.open"
      ref="areaMapRef"
      :selection="hasArea ? draftBounds : null"
      :regions="completedRegionBounds"
      @draw-complete="onDrawComplete"
      @armed-change="drawArmed = $event"
    />

    <div class="oma-form">
      <!-- Shown up front, not only beside DOWNLOAD, so nobody chooses an area
           before finding out it can't be fetched off grid. -->
      <OffGridDownloadNotice v-if="!appStore.isOnline" />

      <AreaSelector
        :armed="drawArmed"
        :get-current-view-bounds="getCurrentViewBounds"
        :has-area="hasArea"
        @toggle-draw="onToggleDraw"
        @area-selected="onDrawComplete"
        @whole-world="onWholeWorld"
        @clear="onClearArea"
      />

      <!-- The area's details only mean anything once one is being chosen:
           hidden until DRAW AREA or USE CURRENT VIEW is pressed. -->
      <template v-if="showsAreaFields">
        <BaseTextField
          :model-value="store.draft.label"
          density="settings"
          label="Label"
          input-id="oma-label-input"
          maxlength="60"
          placeholder="e.g. Lake District"
          spellcheck="false"
          autocomplete="off"
          @update:model-value="store.setDraftLabel"
        />

        <BboxFields :bounds="draftBounds" @update:bounds="onBoundsFieldsUpdate" />

        <DepthPicker
          v-model="maxZoomModel"
          :min-zoom="OFFLINE_MIN_ZOOM"
          :max-zoom="OFFLINE_MAX_ZOOM"
          :terrain-max-zoom="terrainMaxZoom"
        />

        <ContentChecks
          :include-basemap="store.draft.includeBasemap"
          :include-terrain="store.draft.includeTerrain"
          @update:include-basemap="store.setDraftIncludeBasemap"
          @update:include-terrain="store.setDraftIncludeTerrain"
        />
      </template>

      <!-- Estimate and DOWNLOAD only mean anything for an area being chosen. -->
      <DownloadEstimate
        v-if="hasArea"
        :estimate="store.draftEstimate"
        :free-bytes="store.status?.free_bytes ?? 0"
      />

      <p
        v-if="downloadDisabledReason"
        class="settings-location-hint oma-disabled-reason"
        role="alert"
      >
        {{ downloadDisabledReason }}
      </p>
      <p v-if="store.submitError" class="settings-location-error oma-submit-error" role="alert">
        {{ store.submitError }}
      </p>

      <BaseButton
        v-if="hasArea"
        class="oma-download-button"
        type="button"
        variant="primary"
        :disabled="!appStore.isOnline || downloadDisabledReason !== null || store.submitting"
        @click="onDownload"
      >
        DOWNLOAD
      </BaseButton>

      <RegionList
        :regions="store.regions"
        :total-bytes="store.totalDownloadedBytes"
        @select-region="onSelectRegion"
        @delete-region="store.deleteRegion"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * `OfflineMapsSettings` — the shell composing every Offline Maps sub-piece
 * (owner decision: this is the ONLY place the feature lives — no controls on
 * the domain maps). Registered in `SettingsPanel.vue`'s `ALL_SETTINGS` under
 * `section: 'app'`.
 *
 * Owns the wiring between pieces that can't reach each other directly: the
 * map's imperative draw surface (`OfflineAreaMap`'s exposed ref) and the
 * form's buttons (`AreaSelector`), and the store that is everyone else's
 * single source of truth for the draft/regions/status.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  OFFLINE_MAX_ZOOM,
  OFFLINE_MIN_ZOOM,
  useOfflineMapsStore,
  WHOLE_WORLD_BOUNDS,
} from '@sentinel/shell-api/stores/offlineMaps'
import { OFFLINE_DISK_MARGIN_RATIO } from '@sentinel/shell-api/utils/offlineMapEstimate'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import BaseTextField from '@sentinel/ui/base/BaseTextField.vue'
import OfflineAreaMap, { type OfflineRegionOutline } from './OfflineAreaMap.vue'
import AreaSelector from './AreaSelector.vue'
import BboxFields from './BboxFields.vue'
import DepthPicker from './DepthPicker.vue'
import ContentChecks from './ContentChecks.vue'
import DownloadEstimate from './DownloadEstimate.vue'
import OffGridDownloadNotice from './OffGridDownloadNotice.vue'
import RegionList from './RegionList.vue'
import type { LngLatBounds } from './rectangleDrawHandler'
import { isBboxValid } from './bboxValidation'
import type { OfflineRegion } from '@sentinel/shell-api/services/offlineMapsApi'
import '@sentinel/shell-api/settings/styles/locationFields.css'

const appStore = useAppStore()
const store = useOfflineMapsStore()
const settingsStore = useSettingsStore()

const areaMapRef = ref<InstanceType<typeof OfflineAreaMap> | null>(null)
const drawArmed = ref(false)

// Closing Settings removes the map mid-draw without it reporting the draw
// cancelled, so the form would otherwise reopen still showing DRAW armed.
watch(
  () => settingsStore.open,
  (open) => {
    if (!open) drawArmed.value = false
  },
)

const hasArea = computed(() => store.hasDraftArea)
/** Drawing in progress or an area chosen — the label, bounds, depth and content fields show. */
const showsAreaFields = computed(() => drawArmed.value || hasArea.value)
const draftBounds = computed<LngLatBounds>(() => ({
  west: store.draft.west,
  south: store.draft.south,
  east: store.draft.east,
  north: store.draft.north,
}))

const terrainMaxZoom = computed(() => store.status?.terrain_max_zoom ?? 12)

const completedRegionBounds = computed<OfflineRegionOutline[]>(() =>
  store.regions
    .filter((region) => region.status === 'complete')
    .map((region) => ({
      west: region.west,
      south: region.south,
      east: region.east,
      north: region.north,
      label: region.label,
    })),
)

const maxZoomModel = computed({
  get: () => store.draft.maxZoom,
  set: (value: number) => store.setDraftMaxZoom(value),
})

const downloadDisabledReason = computed<string | null>(() => {
  // With no area the estimate and DOWNLOAD are hidden outright, so there is
  // nothing to explain.
  if (!store.hasDraftArea) return null
  if (!isBboxValid(draftBounds.value)) return 'Fix the highlighted area bounds before downloading.'
  if (!store.draft.includeBasemap && !store.draft.includeTerrain) {
    return 'Tick Basemap, Terrain, or both.'
  }
  if (store.status && (!store.status.sources_configured || !store.status.pmtiles_available)) {
    return 'The offline tile source is not available on this server.'
  }
  const estimate = store.draftEstimate
  if (
    estimate &&
    store.status &&
    estimate.totalBytes * OFFLINE_DISK_MARGIN_RATIO > store.status.free_bytes
  ) {
    return 'This exceeds the free disk space available.'
  }
  return null
})

/** DRAW AREA: arm drawing, or cancel it if pressed again before a box is drawn. */
function onToggleDraw(): void {
  if (drawArmed.value) areaMapRef.value?.cancelDraw()
  else areaMapRef.value?.armDraw()
}

function onDrawComplete(bounds: LngLatBounds): void {
  store.setDraftBbox(bounds.west, bounds.south, bounds.east, bounds.north)
}

/** WHOLE WORLD: fill the draft with the whole-world preset and show all of it on the map. */
function onWholeWorld(): void {
  store.selectWholeWorld()
  areaMapRef.value?.flyToBounds(WHOLE_WORLD_BOUNDS)
}

/** CLEAR AREA: drop the selected area, stopping any drawing in progress. */
function onClearArea(): void {
  if (drawArmed.value) areaMapRef.value?.cancelDraw()
  store.clearDraftArea()
}

function onBoundsFieldsUpdate(bounds: LngLatBounds): void {
  store.setDraftBbox(bounds.west, bounds.south, bounds.east, bounds.north)
}

function getCurrentViewBounds(): LngLatBounds | null {
  /* v8 ignore start -- the map renders whenever Settings is open, which it
     must be for USE CURRENT VIEW to be clicked, so its ref is always set by
     then; the guard only satisfies the template ref's nullable type. */
  if (!areaMapRef.value) return null
  /* v8 ignore stop */
  return areaMapRef.value.currentViewBounds()
}

function onSelectRegion(region: OfflineRegion): void {
  areaMapRef.value?.flyToBounds({
    west: region.west,
    south: region.south,
    east: region.east,
    north: region.north,
  })
}

async function onDownload(): Promise<void> {
  // Once queued, the area is the new region's (outlined and listed as such),
  // so drop the selection: the estimate and DOWNLOAD only belong to an area
  // still being chosen.
  if (await store.createRegionFromDraft()) store.clearDraftArea()
}

onMounted(() => {
  // A refresh, not a bootstrap: `App.vue` already fetched status/regions (and
  // started polling anything outstanding) at app start, whether or not
  // Settings was ever opened. Calling these again here just brings the panel
  // up to date with anything that changed while it was closed — it is not
  // what starts or stops polling, which is why there is no matching
  // onUnmounted() to undo it.
  void store.fetchStatus()
  void store.fetchRegions()
})
</script>

<style scoped>
/* Field, label and message styling comes from the settings panel's shared
   `settings-location-*` classes (the LOCATION section), so this group reads
   like every other one. Only the layout lives here. */
.oma-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
}

/* One column the width of the LOCATION fields, so the bounds, the depth
   slider and the label all line up. */
.oma-form {
  display: flex;
  flex-direction: column;
  gap: 48px;
  width: 100%;
  max-width: 464px;
}

/* Every piece of text in the group uses the size of a section description
   (`.settings-item-desc`). Buttons keep the shared settings button style, and
   some text keeps its own smaller size: the field captions (NORTH … LABEL,
   DEPTH) and
   the DOWNLOADED AREAS heading, the DELETE? confirm label beside its buttons,
   and the download progress status beside CANCEL. */
.oma-shell
  :deep(
    :is(p, label, span, dt, dd, h3, li, input):not(
      .ba-form-field__label,
      .base-slider-row-label,
      .lft-row-name,
      .oma-region-list-heading,
      .base-inline-confirm-label,
      .oma-progress-status
    )
  ),
.oma-shell :deep(.oma-region-select),
/* `div.` keeps this ahead of the field's own error size, which has the same
   class-only weight; the list above outranks its targets the same way. */
.oma-shell :deep(div.ba-form-field__error) {
  font-size: var(--settings-text-body);
  line-height: 1.55;
}

.oma-download-button {
  align-self: flex-start;
}
</style>
