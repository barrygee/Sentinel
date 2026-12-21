<script setup lang="ts">
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import { useStagedSetting } from '@sentinel/shell-api/settings/useStagedSetting'
import { useThemeStore, type MapTheme } from '@sentinel/shell-api/stores/theme'

/**
 * The Theme row in Settings › GENERAL: DARK, LIGHT in OpenStreetMap's default
 * colours, NIGHT WATCH — a near-black map with the whole page drawn in red, for
 * use in the dark — or GREEN CAMO, dark greys with a sage accent. NIGHT WATCH is only the label: the stored value, the
 * store and `data-map-theme` still say `night`, so saved configs keep working.
 *
 * The maps repaint (and NIGHT WATCH's red filter comes on) as the choice moves,
 * since MapLibre reloads the style, while the persisted write waits for APPLY
 * CHANGES like every other staged setting. It writes `app.mapTheme`; the store
 * still reads the older boolean `app.lightMapTheme` when that is all a config
 * has.
 */
const theme = useThemeStore()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const MAP_THEME_OPTIONS: ReadonlyArray<{ value: MapTheme; label: string }> = [
  { value: 'dark', label: 'DARK' },
  { value: 'light', label: 'LIGHT' },
  { value: 'night', label: 'NIGHT WATCH' },
  { value: 'green-camo', label: 'GREEN CAMO' },
]

const { value, applyChange } = useStagedSetting<MapTheme>({
  namespace: 'app',
  key: 'mapTheme',
  hydrateFromDb: theme.hydrateMapThemeFromDb,
  readFromStore: () => theme.mapTheme,
  mirrorToStore: theme.setMapTheme,
  stageWrite: (staged) => emit('stage', staged),
})
</script>

<template>
  <BaseSegmentedSetting
    :model-value="value"
    :options="MAP_THEME_OPTIONS"
    accessible-name="Theme"
    @update:model-value="applyChange"
  />
</template>
