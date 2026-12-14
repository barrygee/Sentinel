import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import MapCreditsFootnote from './MapCreditsFootnote.vue'
import { MAP_CREDITS } from './mapCredits'

function mountFootnote() {
  return mount(MapCreditsFootnote, { attachTo: document.body })
}

describe('MapCreditsFootnote', () => {
  it('starts closed, its credits hidden', () => {
    const wrapper = mountFootnote()
    const toggle = wrapper.get('button')

    expect(toggle.text()).toBe('Map data credits')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('ul').isVisible()).toBe(false)
    wrapper.unmount()
  })

  it('uses the settings rows’ toggle in its quiet size, pointing at the list it opens', () => {
    const wrapper = mountFootnote()
    const toggle = wrapper.get('button')

    expect(toggle.classes()).toContain('settings-item-toggle--quiet')
    expect(toggle.attributes('aria-controls')).toBe(wrapper.get('ul').attributes('id'))
    wrapper.unmount()
  })

  it('shows every map credit when opened, and hides them again', async () => {
    const wrapper = mountFootnote()
    const toggle = wrapper.get('button')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('ul').isVisible()).toBe(true)
    expect(wrapper.findAll('a').map((link) => link.attributes('href'))).toEqual(
      MAP_CREDITS.map((credit) => credit.href),
    )

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('ul').isVisible()).toBe(false)
    wrapper.unmount()
  })

  // The list behind every short credit the maps show (and hide on first move):
  // OpenStreetMap's guidelines need the full credits findable in the app.
  it('lists the basemap, National Park and terrain credits, then the Sea map ship data', () => {
    const wrapper = mountFootnote()
    const names = wrapper.findAll('a').map((link) => link.text())

    expect(names).toEqual([
      '© OpenStreetMap contributors',
      '© OpenMapTiles',
      'Protomaps',
      '© ONS, OS (OGL)',
      '© Mapterhorn',
      'Open Waters AIS',
      'Norwegian Coastal Administration',
      'Fintraffic / digitraffic.fi',
    ])
    wrapper.unmount()
  })

  it.each([false, true])('has no accessibility violations (opened: %s)', async (opened) => {
    const wrapper = mountFootnote()
    if (opened) await wrapper.get('button').trigger('click')

    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })
})
