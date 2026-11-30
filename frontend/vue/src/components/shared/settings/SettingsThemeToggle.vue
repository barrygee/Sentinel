<template>
  <ThemeIconToggle
    class="settings-theme-toggle"
    :is-light="theme.settingsTheme === 'light'"
    subject="Settings theme"
    hint-noun="mode"
    @toggle="theme.setSettingsTheme(theme.settingsTheme === 'light' ? 'dark' : 'light')"
  />
</template>

<script setup lang="ts">
/**
 * `SettingsThemeToggle` — the Settings page's dark / light button, in its
 * header. It applies at once and is remembered on this device (the theme
 * store's `settingsTheme`); it is not a staged setting, so APPLY CHANGES
 * doesn't wait on it.
 */
import { useThemeStore } from '@sentinel/shell-api/stores/theme'
import ThemeIconToggle from './ThemeIconToggle.vue'

const theme = useThemeStore()
</script>
