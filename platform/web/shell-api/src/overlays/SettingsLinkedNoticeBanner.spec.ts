import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import SettingsLinkedNoticeBanner from './SettingsLinkedNoticeBanner.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'

/** The map notice whose Settings paths take the operator to the fix. */

const MESSAGE =
  'No SDR Manager device is set as the Off Grid APRS source. Choose one in Settings → LAND.'

describe('SettingsLinkedNoticeBanner', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
    registerSettingsSection({ key: 'land', label: 'LAND', order: 40, domain: true })
  })

  it('shows the message in the map banner, announced as a status', () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, { props: { message: MESSAGE } })
    expect(wrapper.classes()).toContain('map-notice')
    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.find('.warning-notice-message').text()).toBe(`Warning: ${MESSAGE}`)
  })

  it('makes the Settings path a link to its section', async () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, { props: { message: MESSAGE } })
    await wrapper.find('.settings-path-link').trigger('click')

    const settingsStore = useSettingsStore()
    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('land')
  })

  it('passes an action through', () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, {
      props: { message: MESSAGE },
      slots: { action: '<button type="button" class="take">Take control</button>' },
    })
    expect(wrapper.find('.warning-notice-action .take').text()).toBe('Take control')
  })

  it('renders no action wrapper without an action', () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, { props: { message: MESSAGE } })
    expect(wrapper.find('.warning-notice-action').exists()).toBe(false)
  })

  it('passes the close button through and re-emits dismiss', async () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, {
      props: { message: MESSAGE, dismissible: true },
    })
    await wrapper.find('.warning-notice-dismiss').trigger('click')
    expect(wrapper.emitted('dismiss')).toHaveLength(1)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(SettingsLinkedNoticeBanner, { props: { message: MESSAGE } })
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
