import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useLocalSdrStore } from '../../stores/localSdrStore'
import { expectNoAxeViolations } from '../../testing/componentTestUtils'
import { setSettingsPlacement } from '../../utils/settingsPlacement'
import LocationMissingNotice from './LocationMissingNotice.vue'

describe('LocationMissingNotice', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    setSettingsPlacement({ signInPlace: 'SDR Manager Password', locationOnSamePage: false })
    document.body.innerHTML = ''
  })

  it('is absent before the location has been read', () => {
    expect(mount(LocationMissingNotice).find('.warning-notice').exists()).toBe(false)
  })

  it('is absent when the location is set', () => {
    useLocalSdrStore().location = { latitude: 51.5, longitude: -0.1 }
    expect(mount(LocationMissingNotice).find('.warning-notice').exists()).toBe(false)
  })

  it.each([
    ['latitude', { latitude: null, longitude: -0.1 }],
    ['longitude', { latitude: 51.5, longitude: null }],
    ['both', { latitude: null, longitude: null }],
  ])('warns when the %s is blank', (_which, location) => {
    useLocalSdrStore().location = location
    const wrapper = mount(LocationMissingNotice)
    expect(wrapper.get('.warning-notice').text()).toContain('location is not set')
  })

  it('opens App Settings from SET LOCATION', async () => {
    useLocalSdrStore().location = { latitude: null, longitude: null }
    const settings = useSettingsStore()
    expect(settings.open).toBe(false)
    const wrapper = mount(LocationMissingNotice)
    await wrapper.get('button').trigger('click')
    expect(settings.open).toBe(true)
    expect(settings.activeSection).toBe('app')
  })

  it('focuses the Location card’s first field instead when it is on this same page', async () => {
    setSettingsPlacement({ signInPlace: 'SDRs on This Machine', locationOnSamePage: true })
    useLocalSdrStore().location = { latitude: null, longitude: null }
    // Core's Location card, as SDR Manager-only mode's page renders it below the SDRs.
    const fields = document.createElement('div')
    fields.className = 'settings-location-fields'
    fields.innerHTML = '<input id="latitude" /><input id="longitude" />'
    document.body.append(fields)
    const settings = useSettingsStore()
    const wrapper = mount(LocationMissingNotice)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(document.activeElement?.id).toBe('latitude')
    expect(settings.open).toBe(false)
  })

  it('unfolds the NAME & LOCATION group around the field before focusing it', async () => {
    setSettingsPlacement({ signInPlace: 'SDRs on This Machine', locationOnSamePage: true })
    useLocalSdrStore().location = { latitude: null, longitude: null }
    const groupToggle = document.createElement('button')
    groupToggle.setAttribute('aria-controls', 'settings-group-name-location')
    groupToggle.setAttribute('aria-expanded', 'false')
    const groupBody = document.createElement('div')
    groupBody.id = 'settings-group-name-location'
    groupBody.style.display = 'none'
    groupBody.innerHTML =
      '<div class="settings-location-fields"><input id="latitude" /><input id="longitude" /></div>'
    groupToggle.addEventListener('click', () => {
      groupBody.style.display = ''
      groupToggle.setAttribute('aria-expanded', 'true')
    })
    document.body.append(groupToggle, groupBody)
    const wrapper = mount(LocationMissingNotice)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(groupToggle.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.id).toBe('latitude')
  })

  it('does nothing, and does not throw, when the same page has no Location card', async () => {
    setSettingsPlacement({ signInPlace: 'SDRs on This Machine', locationOnSamePage: true })
    useLocalSdrStore().location = { latitude: null, longitude: null }
    const settings = useSettingsStore()
    const wrapper = mount(LocationMissingNotice)
    await wrapper.get('button').trigger('click')
    expect(document.activeElement).toBe(document.body)
    expect(settings.open).toBe(false)
  })

  it('names the action for assistive technology and has no violations', async () => {
    useLocalSdrStore().location = { latitude: null, longitude: null }
    const wrapper = mount(LocationMissingNotice)
    expect(wrapper.get('button').text()).toBe('SET LOCATION')
    await expectNoAxeViolations(wrapper)
  })
})
