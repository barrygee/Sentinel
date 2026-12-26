import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import SettingsPathText from './SettingsPathText.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  registerSettingsSection,
  resetSettingsRegistryForTests,
} from '@sentinel/shell-api/shell/settingsRegistry'

/** A notice's text with its Settings paths drawn as links to their sections. */

describe('SettingsPathText', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetSettingsRegistryForTests()
    registerSettingsSection({ key: 'sea', label: 'SEA', order: 30, domain: true })
  })

  it('draws the path as a button and the rest as plain text', () => {
    const wrapper = mount(SettingsPathText, {
      props: { message: 'Choose one in Settings → SEA.' },
    })
    const link = wrapper.find('button.settings-path-link')
    expect(link.attributes('type')).toBe('button')
    expect(link.text()).toBe('Settings → SEA')
  })

  it('keeps the spaces round the link, so the sentence reads on', () => {
    const host = mount(
      { components: { SettingsPathText }, template: '<p><SettingsPathText :message="m" /></p>' },
      { data: () => ({ m: 'Choose one in Settings → SEA.' }) },
    )
    expect(host.element.textContent).toBe('Choose one in Settings → SEA.')
  })

  it('opens the Settings panel on the path’s section when clicked', async () => {
    const wrapper = mount(SettingsPathText, {
      props: { message: 'Choose one in Settings → SEA.' },
    })
    const settingsStore = useSettingsStore()
    expect(settingsStore.open).toBe(false)

    await wrapper.find('.settings-path-link').trigger('click')

    expect(settingsStore.open).toBe(true)
    expect(settingsStore.activeSection).toBe('sea')
    expect(settingsStore.activePage).toBeNull()
  })

  it('opens the page the path names', async () => {
    const wrapper = mount(SettingsPathText, {
      props: { message: 'Check Settings › SEA › CHARTS.' },
    })
    await wrapper.find('.settings-path-link').trigger('click')
    expect(useSettingsStore().activePage).toBe('CHARTS')
  })

  it('draws no link for a message without a known path', () => {
    const wrapper = mount(SettingsPathText, {
      props: { message: 'Check Settings → SDR Manager.' },
    })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.text()).toBe('Check Settings → SDR Manager.')
  })

  it('follows a change of message', async () => {
    const wrapper = mount(SettingsPathText, { props: { message: 'Nothing to fix.' } })
    expect(wrapper.find('button').exists()).toBe(false)

    await wrapper.setProps({ message: 'Fix it in Settings → SEA.' })
    expect(wrapper.find('.settings-path-link').text()).toBe('Settings → SEA')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(
      { components: { SettingsPathText }, template: '<p><SettingsPathText :message="m" /></p>' },
      { data: () => ({ m: 'Choose one in Settings → SEA.' }) },
    )
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
