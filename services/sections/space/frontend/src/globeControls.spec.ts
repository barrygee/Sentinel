// The small 3D globe controls: the rail's 2D/3D and AUTO-ROTATE switches,
// and the accordion's Add to 3D globe action.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import SatelliteGlobeToggle from './SatelliteGlobeToggle.vue'
import SpaceGlobeRotateButton from './SpaceGlobeRotateButton.vue'
import SpaceViewModeButton from './SpaceViewModeButton.vue'
import { MAX_GLOBE_SATELLITES, useSpaceStore } from './stores/space'

let wrapper: VueWrapper | null = null

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('SpaceViewModeButton', () => {
  it('offers the 3D globe from the flat map', () => {
    wrapper = mount(SpaceViewModeButton, { props: { mode: '2d' } })
    const button = wrapper.get('#space-view-mode-btn')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.attributes('aria-label')).toBe('3D globe')
    expect(wrapper.html()).toContain('3D GLOBE')
  })

  it('shows as pressed in 3D, offering the flat map back', () => {
    wrapper = mount(SpaceViewModeButton, { props: { mode: '3d' } })
    expect(wrapper.get('#space-view-mode-btn').attributes('aria-pressed')).toBe('true')
    expect(wrapper.html()).toContain('FLAT MAP')
  })

  it('asks to switch when pressed', async () => {
    wrapper = mount(SpaceViewModeButton, { props: { mode: '2d' } })
    await wrapper.get('#space-view-mode-btn').trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })

  it('has no axe violations', async () => {
    wrapper = mount(SpaceViewModeButton, { props: { mode: '3d' }, attachTo: document.body })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SpaceGlobeRotateButton', () => {
  it('reports whether the globe is turning, and asks to toggle it when pressed', async () => {
    wrapper = mount(SpaceGlobeRotateButton, { props: { active: false } })
    const button = wrapper.get('#space-globe-rotate-btn')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.attributes('aria-label')).toBe('Auto-rotate globe')
    await button.trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
    await wrapper.setProps({ active: true })
    expect(button.attributes('aria-pressed')).toBe('true')
  })

  it('has no axe violations', async () => {
    wrapper = mount(SpaceGlobeRotateButton, { props: { active: true }, attachTo: document.body })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SatelliteGlobeToggle', () => {
  const button = () => wrapper!.get('button')

  it('adds the satellite to the globe, then takes it off', async () => {
    wrapper = mount(SatelliteGlobeToggle, { props: { noradId: '48274', name: 'CSS' } })
    expect(button().attributes('aria-label')).toBe('Add to 3D globe')
    await button().trigger('click')
    expect(useSpaceStore().isOnGlobe('48274')).toBe(true)
    expect(button().attributes('aria-label')).toBe('Remove from 3D globe')
    await button().trigger('click')
    expect(useSpaceStore().isOnGlobe('48274')).toBe(false)
  })

  it('does not toggle the accordion row it sits in', async () => {
    let rowClicks = 0
    const row = document.createElement('div')
    row.addEventListener('click', () => rowClicks++)
    document.body.appendChild(row)
    wrapper = mount(SatelliteGlobeToggle, {
      props: { noradId: '48274', name: 'CSS' },
      attachTo: row,
    })
    await button().trigger('click')
    expect(rowClicks).toBe(0)
    row.remove()
  })

  it('is disabled and says so when the globe is full, but still removes one on it', async () => {
    const store = useSpaceStore()
    for (let index = 0; index < MAX_GLOBE_SATELLITES; index++) {
      store.toggleGlobeSatellite(String(index), `SAT ${index}`)
    }
    wrapper = mount(SatelliteGlobeToggle, { props: { noradId: '99', name: 'NEW' } })
    expect(button().attributes('aria-label')).toBe('3D globe is full (12 satellites)')
    expect(button().attributes('disabled')).toBeDefined()
    await wrapper.setProps({ noradId: '0', name: 'SAT 0' })
    expect(button().attributes('disabled')).toBeUndefined()
    expect(button().attributes('aria-label')).toBe('Remove from 3D globe')
  })

  it('has no axe violations', async () => {
    wrapper = mount(SatelliteGlobeToggle, {
      props: { noradId: '48274', name: 'CSS' },
      attachTo: document.body,
    })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})
