// The small 3D globe controls: the VIEW panel's MAP / GLOBE and AUTO-ROTATE switches,
// and the accordion's Add to map action.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import SatelliteMapToggle from './SatelliteMapToggle.vue'
import SpaceGlobeRotateButton from './SpaceGlobeRotateButton.vue'
import SpaceViewModeOption from './SpaceViewModeOption.vue'
import SpaceViewModeSwitch from './SpaceViewModeSwitch.vue'
import { MAX_MAP_SATELLITES, useSpaceStore } from './stores/space'

let wrapper: VueWrapper | null = null

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('SpaceViewModeOption', () => {
  function mountOption(active: boolean) {
    return mount(SpaceViewModeOption, {
      props: { label: 'MAP', active },
      slots: { default: '<svg aria-hidden="true" class="option-icon"></svg>' },
    })
  }

  it('is an icon button named and tooltipped by its label', () => {
    wrapper = mountOption(false)
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('MAP')
    expect(button.attributes('data-tooltip')).toBe('MAP')
    expect(button.find('.option-icon').exists()).toBe(true)
    expect(button.text()).toBe('')
  })

  it('is drawn as a sub-button, like the MAP LAYERS overlay switches', () => {
    wrapper = mountOption(false)
    expect(wrapper.get('button').classes()).toEqual(
      expect.arrayContaining(['sm-btn', 'sm-sub-btn']),
    )
  })

  it('shows as pressed and highlighted only while its view shows', async () => {
    wrapper = mountOption(false)
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
    expect(wrapper.get('button').classes()).not.toContain('active')

    await wrapper.setProps({ active: true })
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('button').classes()).toContain('active')
  })

  it('asks to be selected when pressed while not showing', async () => {
    wrapper = mountOption(false)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('stays selected when pressed again: it asks for nothing', async () => {
    wrapper = mountOption(true)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('has no axe violations', async () => {
    wrapper = mount(SpaceViewModeOption, {
      props: { label: 'GLOBE', active: true },
      slots: { default: '<svg aria-hidden="true"></svg>' },
      attachTo: document.body,
    })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SpaceViewModeSwitch', () => {
  const mapButton = () => wrapper!.get('#space-view-map-btn')
  const globeButton = () => wrapper!.get('#space-view-globe-btn')

  it('shows MAP then GLOBE, each as an icon', () => {
    wrapper = mount(SpaceViewModeSwitch, { props: { mode: '2d' } })
    const buttons = wrapper.findAll('button')
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual(['MAP', 'GLOBE'])
    for (const button of buttons) expect(button.find('svg').exists()).toBe(true)
  })

  it('selects exactly the view showing', async () => {
    wrapper = mount(SpaceViewModeSwitch, { props: { mode: '2d' } })
    expect([mapButton(), globeButton()].map((button) => button.attributes('aria-pressed'))).toEqual(
      ['true', 'false'],
    )

    await wrapper.setProps({ mode: '3d' })
    expect([mapButton(), globeButton()].map((button) => button.attributes('aria-pressed'))).toEqual(
      ['false', 'true'],
    )
  })

  it('asks for the other view when it is pressed, and for nothing when the current one is', async () => {
    wrapper = mount(SpaceViewModeSwitch, { props: { mode: '2d' } })
    await mapButton().trigger('click')
    expect(wrapper.emitted('select')).toBeUndefined()

    await globeButton().trigger('click')
    expect(wrapper.emitted('select')).toEqual([['3d']])

    await wrapper.setProps({ mode: '3d' })
    await mapButton().trigger('click')
    expect(wrapper.emitted('select')).toEqual([['3d'], ['2d']])
  })

  it('has no axe violations', async () => {
    wrapper = mount(SpaceViewModeSwitch, { props: { mode: '3d' }, attachTo: document.body })
    expect(await axe(document.body)).toHaveNoViolations()
  })
})

describe('SpaceGlobeRotateButton', () => {
  it('reports whether the globe is turning, and asks to toggle it when pressed', async () => {
    wrapper = mount(SpaceGlobeRotateButton, { props: { active: false } })
    const button = wrapper.get('#space-globe-rotate-btn')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.attributes('aria-label')).toBe('Auto-rotate globe')
    expect(button.attributes('data-tooltip')).toBe('AUTO-ROTATE')
    // Drawn as a sub-button, like the MAP LAYERS overlay switches.
    expect(button.classes()).toEqual(expect.arrayContaining(['sm-btn', 'sm-sub-btn']))
    expect(button.classes()).not.toContain('active')
    await button.trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
    await wrapper.setProps({ active: true })
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(button.classes()).toContain('active')
  })

  it('has no axe violations', async () => {
    wrapper = mount(SpaceGlobeRotateButton, { props: { active: true }, attachTo: document.body })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SatelliteMapToggle', () => {
  const button = () => wrapper!.get('button')

  it('adds the satellite to the map, then takes it off', async () => {
    wrapper = mount(SatelliteMapToggle, { props: { noradId: '48274', name: 'CSS' } })
    expect(button().attributes('aria-label')).toBe('Add to map')
    await button().trigger('click')
    expect(useSpaceStore().isOnMap('48274')).toBe(true)
    expect(button().attributes('aria-label')).toBe('Remove from map')
    await button().trigger('click')
    expect(useSpaceStore().isOnMap('48274')).toBe(false)
  })

  it('does not toggle the accordion row it sits in', async () => {
    let rowClicks = 0
    const row = document.createElement('div')
    row.addEventListener('click', () => rowClicks++)
    document.body.appendChild(row)
    wrapper = mount(SatelliteMapToggle, {
      props: { noradId: '48274', name: 'CSS' },
      attachTo: row,
    })
    await button().trigger('click')
    expect(rowClicks).toBe(0)
    row.remove()
  })

  it('is disabled and says so when the map list is full, but still removes one on it', async () => {
    const store = useSpaceStore()
    for (let index = 0; index < MAX_MAP_SATELLITES; index++) {
      store.toggleMapSatellite(String(index), `SAT ${index}`)
    }
    wrapper = mount(SatelliteMapToggle, { props: { noradId: '99', name: 'NEW' } })
    expect(button().attributes('aria-label')).toBe('Map list is full (12 satellites)')
    expect(button().attributes('disabled')).toBeDefined()
    await wrapper.setProps({ noradId: '0', name: 'SAT 0' })
    expect(button().attributes('disabled')).toBeUndefined()
    expect(button().attributes('aria-label')).toBe('Remove from map')
  })

  it('has no axe violations', async () => {
    wrapper = mount(SatelliteMapToggle, {
      props: { noradId: '48274', name: 'CSS' },
      attachTo: document.body,
    })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})
