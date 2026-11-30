<script setup lang="ts">
import ThemeIconToggle from './ThemeIconToggle.vue'
import { useStagedSetting } from '@sentinel/shell-api/settings/useStagedSetting'
import { useThemeStore, type MapTheme } from '@sentinel/shell-api/stores/theme'

/**
 * Settings row for the BASEMAP palette, separate from the interface: dark, or
 * light in OpenStreetMap's default colours, flipped by the sun / moon button.
 *
 * The maps repaint as the choice moves (MapLibre reloads the style) while the
 * persisted write waits for APPLY CHANGES like every other staged setting.
 * It writes `app.mapTheme`; the store still reads the older boolean
 * `app.lightMapTheme` when that is all a config has.
 */
const theme = useThemeStore()
const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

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
  <ThemeIconToggle
    :is-light="value === 'light'"
    subject="Map style"
    hint-noun="map"
    @toggle="applyChange(value === 'light' ? 'dark' : 'light')"
  />
</template>
