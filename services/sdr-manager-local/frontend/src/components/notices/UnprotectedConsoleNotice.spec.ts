import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useLocalAuthStore } from '../../stores/localAuthStore'
import { expectNoAxeViolations } from '../../testing/componentTestUtils'
import { NEW_PASSWORD_FIELD_ID } from '../auth/consolePasswordField'
import UnprotectedConsoleNotice from './UnprotectedConsoleNotice.vue'

describe('UnprotectedConsoleNotice', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('is absent until the auth state has been read', () => {
    expect(mount(UnprotectedConsoleNotice).find('.warning-notice').exists()).toBe(false)
  })

  it('is absent when a console password is set', () => {
    const auth = useLocalAuthStore()
    auth.loaded = true
    auth.passwordSet = true
    expect(mount(UnprotectedConsoleNotice).find('.warning-notice').exists()).toBe(false)
  })

  it('warns when the console has no password', () => {
    const auth = useLocalAuthStore()
    auth.loaded = true
    auth.passwordSet = false
    const wrapper = mount(UnprotectedConsoleNotice)
    expect(wrapper.get('.warning-notice').text()).toContain('has no password')
  })

  /** A stand-in for the password card's new-password field. */
  function passwordField(): HTMLInputElement {
    const field = document.createElement('input')
    field.id = NEW_PASSWORD_FIELD_ID
    return field
  }

  async function clickSetPassword(wrapper: VueWrapper): Promise<void> {
    await wrapper.get('button').trigger('click')
    // The click handler waits a tick and a frame before its second look.
    await flushPromises()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await flushPromises()
  }

  it('moves focus to the new-password field and scrolls it into view when it is on this page', async () => {
    useLocalAuthStore().loaded = true
    const openPanel = vi.spyOn(useSettingsStore(), 'openPanel')
    const field = passwordField()
    document.body.append(field)
    const scrollIntoView = vi.spyOn(field, 'scrollIntoView')
    const wrapper = mount(UnprotectedConsoleNotice)
    await clickSetPassword(wrapper)
    expect(document.activeElement).toBe(field)
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
    // Already here: no page change.
    expect(openPanel).not.toHaveBeenCalled()
  })

  it('opens the password card first when it is folded, then focuses the field', async () => {
    useLocalAuthStore().loaded = true
    // The card as SettingRow renders it folded: a toggle, and the field in a hidden body.
    const card = document.createElement('div')
    card.className = 'settings-item'
    const cardToggle = document.createElement('button')
    cardToggle.className = 'settings-item-toggle'
    cardToggle.setAttribute('aria-expanded', 'false')
    const body = document.createElement('div')
    body.style.display = 'none'
    const field = passwordField()
    body.append(field)
    card.append(cardToggle, body)
    cardToggle.addEventListener('click', () => {
      body.style.display = ''
      cardToggle.setAttribute('aria-expanded', 'true')
    })
    const toggleClicks = vi.fn()
    cardToggle.addEventListener('click', toggleClicks)
    document.body.append(card)
    const wrapper = mount(UnprotectedConsoleNotice)
    await clickSetPassword(wrapper)
    expect(toggleClicks).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(field)
  })

  it('leaves an already open password card open', async () => {
    useLocalAuthStore().loaded = true
    const card = document.createElement('div')
    card.className = 'settings-item'
    const cardToggle = document.createElement('button')
    cardToggle.className = 'settings-item-toggle'
    cardToggle.setAttribute('aria-expanded', 'true')
    const toggleClicks = vi.fn()
    cardToggle.addEventListener('click', toggleClicks)
    const field = passwordField()
    card.append(cardToggle, field)
    document.body.append(card)
    const wrapper = mount(UnprotectedConsoleNotice)
    await clickSetPassword(wrapper)
    // Clicking it would fold the card away from under the field.
    expect(toggleClicks).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(field)
  })

  it('goes to App Settings first when the field is on another page, then focuses it there', async () => {
    useLocalAuthStore().loaded = true
    const field = passwordField()
    const scrollIntoView = vi.spyOn(field, 'scrollIntoView')
    // Opening App Settings is what renders the password card.
    const openPanel = vi
      .spyOn(useSettingsStore(), 'openPanel')
      .mockImplementation(() => void document.body.append(field))
    const wrapper = mount(UnprotectedConsoleNotice)
    await clickSetPassword(wrapper)
    expect(openPanel).toHaveBeenCalledWith('app')
    expect(document.activeElement).toBe(field)
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
  })

  it('does nothing more, and does not throw, when App Settings has no password card either', async () => {
    useLocalAuthStore().loaded = true
    const openPanel = vi.spyOn(useSettingsStore(), 'openPanel').mockImplementation(() => {})
    const wrapper = mount(UnprotectedConsoleNotice)
    await expect(clickSetPassword(wrapper)).resolves.toBeUndefined()
    expect(openPanel).toHaveBeenCalledWith('app')
    expect(document.activeElement).toBe(document.body)
  })

  it('has no accessibility violations', async () => {
    useLocalAuthStore().loaded = true
    const wrapper = mount(UnprotectedConsoleNotice)
    expect(wrapper.get('button').text()).toBe('SET A PASSWORD')
    await expectNoAxeViolations(wrapper)
  })
})
