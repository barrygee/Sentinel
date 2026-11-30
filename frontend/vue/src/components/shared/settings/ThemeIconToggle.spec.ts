import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import ThemeIconToggle from './ThemeIconToggle.vue'

function mountToggle(isLight: boolean) {
  return mount(ThemeIconToggle, { props: { isLight, subject: 'Map style', hintNoun: 'map' } })
}

describe('ThemeIconToggle', () => {
  it('shows a sun while dark: the mode a click switches to', () => {
    const button = mountToggle(false).get('button')
    expect(button.attributes('type')).toBe('button')
    expect(button.find('circle').exists()).toBe(true)
    expect(button.attributes('aria-label')).toBe('Map style: dark. Switch to light')
    expect(button.attributes('data-tooltip')).toBe('Light map')
  })

  it('shows a moon while light', () => {
    const button = mountToggle(true).get('button')
    expect(button.find('circle').exists()).toBe(false)
    expect(button.find('path').exists()).toBe(true)
    expect(button.attributes('aria-label')).toBe('Map style: light. Switch to dark')
    expect(button.attributes('data-tooltip')).toBe('Dark map')
  })

  it('keeps its icon out of the accessibility tree', () => {
    expect(mountToggle(false).get('svg').attributes('aria-hidden')).toBe('true')
  })

  it('only reports the click: the caller flips the value', async () => {
    const wrapper = mountToggle(false)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
    expect(wrapper.get('button').attributes('aria-label')).toContain('dark')
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountToggle(false).html())).toHaveNoViolations()
  })
})
