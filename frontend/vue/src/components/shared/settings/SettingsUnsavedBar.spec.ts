import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsUnsavedBar from './SettingsUnsavedBar.vue'

function mountBar(changedLabels: string[], status = { message: '', className: '' }) {
  return mount(SettingsUnsavedBar, {
    props: { changedLabels, statusMessage: status.message, statusClass: status.className },
  })
}

describe('SettingsUnsavedBar', () => {
  it('says nothing while nothing is waiting, offers APPLY CHANGES alone and stays quiet', () => {
    const wrapper = mountBar([])
    // The status region stays, empty, so the first change is still announced.
    expect(wrapper.get('[role="status"]').text()).toBe('')
    expect(wrapper.find('#settings-discard-btn').exists()).toBe(false)
    expect(wrapper.get('#settings-apply-btn').text()).toBe('APPLY CHANGES')
    expect(wrapper.classes()).not.toContain('settings-unsaved-bar--dirty')
  })

  it('counts one change in the singular and names its setting', () => {
    const wrapper = mountBar(['Map Style'])
    expect(wrapper.get('[role="status"]').text()).toBe('1 unsaved change · Map Style')
    expect(wrapper.classes()).toContain('settings-unsaved-bar--dirty')
  })

  it('announces the first change in the status region that was already there', async () => {
    const wrapper = mountBar([])
    const statusRegion = wrapper.get('[role="status"]').element
    await wrapper.setProps({ changedLabels: ['Map Style'] })
    // The same element, not a new one: a live region added with its text
    // already in it is not announced.
    expect(wrapper.get('[role="status"]').element).toBe(statusRegion)
    expect(statusRegion.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '1 unsaved change · Map Style',
    )
  })

  it('counts several in the plural and lists them all', () => {
    expect(mountBar(['Map Style', 'Alert Sound']).get('[role="status"]').text()).toBe(
      '2 unsaved changes · Map Style, Alert Sound',
    )
  })

  it('offers DISCARD only while something is waiting', () => {
    expect(mountBar(['Map Style']).get('#settings-discard-btn').text()).toBe('DISCARD')
  })

  it('asks the page to apply or discard', async () => {
    const wrapper = mountBar(['Map Style'])
    await wrapper.get('#settings-apply-btn').trigger('click')
    await wrapper.get('#settings-discard-btn').trigger('click')
    expect(wrapper.emitted('apply')).toHaveLength(1)
    expect(wrapper.emitted('discard')).toHaveLength(1)
  })

  it('shows APPLY CHANGES’ outcome in its look', () => {
    const status = mountBar([], { message: 'SAVED', className: 'settings-apply-status--ok' }).get(
      '#settings-apply-status',
    )
    expect(status.text()).toBe('SAVED')
    expect(status.classes()).toContain('settings-apply-status--ok')
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountBar(['Map Style']).html())).toHaveNoViolations()
  })

  it('has no accessibility violations with nothing waiting', async () => {
    expect(await axe(mountBar([]).html())).toHaveNoViolations()
  })
})
