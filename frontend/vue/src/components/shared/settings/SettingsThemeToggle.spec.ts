import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SettingsThemeToggle from './SettingsThemeToggle.vue'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

describe('SettingsThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('starts dark, offering light', () => {
    const button = mount(SettingsThemeToggle).get('button')
    expect(button.attributes('aria-label')).toBe('Settings theme: dark. Switch to light')
    expect(button.attributes('data-tooltip')).toBe('Light mode')
  })

  it('flips the Settings theme on each click, at once and remembered', async () => {
    const wrapper = mount(SettingsThemeToggle)
    await wrapper.get('button').trigger('click')
    expect(useThemeStore().settingsTheme).toBe('light')
    expect(localStorage.getItem('sentinel_settings_theme')).toBe('"light"')
    expect(wrapper.get('button').attributes('data-tooltip')).toBe('Dark mode')
    await wrapper.get('button').trigger('click')
    expect(useThemeStore().settingsTheme).toBe('dark')
  })

  it('leaves the map and the interface alone', async () => {
    const wrapper = mount(SettingsThemeToggle)
    await wrapper.get('button').trigger('click')
    expect(useThemeStore().mapTheme).toBe('dark')
    expect(useThemeStore().theme).toBe('dark')
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mount(SettingsThemeToggle).html())).toHaveNoViolations()
  })
})
