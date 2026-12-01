import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsGroupCard from './SettingsGroupCard.vue'
import ChevronIcon from '@sentinel/ui/icons/ChevronIcon.vue'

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

  describe('collapsible', () => {
    function mountFolding(open: boolean) {
      return mount(SettingsGroupCard, {
        props: { label: 'MAP', cardId: 'settings-group-app-map', collapsible: true, open },
        slots: { default: '<p class="row">Map Style</p>' },
        attachTo: document.body,
      })
    }

    it('makes the heading a button that names and controls the rows', () => {
      const wrapper = mountFolding(false)
      const toggle = wrapper.get('h3 button')
      expect(toggle.attributes('type')).toBe('button')
      expect(toggle.text()).toBe('MAP')
      expect(toggle.attributes('aria-controls')).toBe('settings-group-app-map-body')
      expect(wrapper.get('.settings-group-card-body').attributes('id')).toBe(
        'settings-group-app-map-body',
      )
      // The button takes focus by Tab, so the heading no longer needs tabindex.
      expect(wrapper.get('h3').attributes('tabindex')).toBeUndefined()
      wrapper.unmount()
    })

    it('hides the rows while folded, keeping them mounted', () => {
      const wrapper = mountFolding(false)
      expect(wrapper.get('h3 button').attributes('aria-expanded')).toBe('false')
      expect(wrapper.get('.row').isVisible()).toBe(false)
      expect(wrapper.get('h3').classes()).toContain('settings-group-card-heading--folded')
      wrapper.unmount()
    })

    it('shows the rows when open', () => {
      const wrapper = mountFolding(true)
      expect(wrapper.get('h3 button').attributes('aria-expanded')).toBe('true')
      expect(wrapper.get('.row').isVisible()).toBe(true)
      expect(wrapper.get('h3').classes()).not.toContain('settings-group-card-heading--folded')
      wrapper.unmount()
    })

    it('asks its parent to toggle it when the heading is clicked', async () => {
      const wrapper = mountFolding(false)
      await wrapper.get('h3 button').trigger('click')
      expect(wrapper.emitted('toggle')).toHaveLength(1)
      wrapper.unmount()
    })

    it('points its chevron the way the rows are', () => {
      const folded = mountFolding(false)
      expect(folded.findComponent(ChevronIcon).props('open')).toBe(false)
      folded.unmount()
      const open = mountFolding(true)
      expect(open.findComponent(ChevronIcon).props('open')).toBe(true)
      open.unmount()
    })

    it('shows its rows without a toggle when not collapsible', () => {
      const wrapper = mountCard('MAP')
      expect(wrapper.find('h3 button').exists()).toBe(false)
      expect(wrapper.get('.row').isVisible()).toBe(true)
    })

    it.each([false, true])('has no accessibility violations (open: %s)', async (open) => {
      const wrapper = mountFolding(open)
      expect(await axe(wrapper.element)).toHaveNoViolations()
      wrapper.unmount()
    })
  })
})
