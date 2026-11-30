import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsGroupCard from './SettingsGroupCard.vue'

function mountCard(label: string | undefined) {
  return mount(SettingsGroupCard, {
    props: { label, cardId: 'settings-group-app-map' },
    slots: { default: '<p class="row">Map Style</p>' },
  })
}

describe('SettingsGroupCard', () => {
  it('is a region named by its heading, holding its rows', () => {
    const wrapper = mountCard('MAP')
    const card = wrapper.get('section')
    const heading = wrapper.get('h3')
    expect(card.attributes('id')).toBe('settings-group-app-map')
    expect(heading.text()).toBe('MAP')
    expect(heading.attributes('id')).toBe('settings-group-app-map-heading')
    expect(card.attributes('aria-labelledby')).toBe('settings-group-app-map-heading')
    expect(card.get('.row').text()).toBe('Map Style')
  })

  it('lets the heading take focus when the nav jumps to the card, but not by Tab', () => {
    expect(mountCard('MAP').get('h3').attributes('tabindex')).toBe('-1')
  })

  it('has no heading, and no name, for settings above the first group', () => {
    const wrapper = mountCard(undefined)
    expect(wrapper.find('h3').exists()).toBe(false)
    expect(wrapper.get('section').attributes('aria-labelledby')).toBeUndefined()
    expect(wrapper.find('.row').exists()).toBe(true)
  })

  it('has no accessibility violations', async () => {
    expect(await axe(mountCard('MAP').html())).toHaveNoViolations()
  })
})
