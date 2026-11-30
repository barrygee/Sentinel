import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsNavItem from './SettingsNavItem.vue'

function mountItem(props: Partial<{ active: boolean; needsAttention: boolean }> = {}) {
  return mount(SettingsNavItem, {
    props: { sectionKey: 'air', label: 'AIR', active: false, needsAttention: false, ...props },
  })
}

describe('SettingsNavItem', () => {
  it('is a button named by the section, with its icon', () => {
    const button = mountItem().get('button')
    expect(button.attributes('type')).toBe('button')
    expect(button.get('.settings-nav-item-label').text()).toBe('AIR')
    expect(button.find('svg.settings-nav-icon').exists()).toBe(true)
  })

  it.each([
    [false, 'false'],
    [true, 'true'],
  ])('says whether it is the section showing (active=%s)', (active, pressed) => {
    const button = mountItem({ active }).get('button')
    expect(button.attributes('aria-pressed')).toBe(pressed)
    expect(button.classes().includes('settings-nav-item--active')).toBe(active)
  })

  it('marks a section that needs attention, in words as well as a dot', () => {
    const wrapper = mountItem({ needsAttention: true })
    expect(wrapper.find('.settings-attention-dot').exists()).toBe(true)
    expect(wrapper.get('button').text()).toBe('AIR(needs attention)')
  })

  it('shows no mark while nothing needs attention', () => {
    expect(mountItem().find('.settings-attention-dot').exists()).toBe(false)
  })

  it('asks to show its section when clicked', async () => {
    const wrapper = mountItem()
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountItem({ active: true, needsAttention: true }).html())).toHaveNoViolations()
  })
})
