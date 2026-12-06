import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import SpaceViewMenu from './SpaceViewMenu.vue'
import { useSpaceStore } from './stores/space'

enableAutoUnmount(afterEach)

const VIEW_MODE_KEY = 'sentinel_space_viewMode'

function mountMenu() {
  return mount(SpaceViewMenu, { attachTo: document.body })
}

// v-show hides the closed panel with an inline display:none.
function panelShown(wrapper: ReturnType<typeof mountMenu>): boolean {
  return (wrapper.get('#space-view-panel').element as HTMLElement).style.display !== 'none'
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('SpaceViewMenu trigger', () => {
  it('is one VIEW rail button that controls the closed VIEW panel', () => {
    const wrapper = mountMenu()
    const button = wrapper.get('#space-view-btn')
    expect(button.attributes('data-tooltip')).toBe('VIEW')
    expect(button.attributes('aria-controls')).toBe('space-view-panel')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.classes()).not.toContain('active')
    expect(panelShown(wrapper)).toBe(false)
  })

  it('opens and closes the panel, highlighted only while open', async () => {
    const wrapper = mountMenu()
    const button = wrapper.get('#space-view-btn')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(button.classes()).toContain('active')
    expect(panelShown(wrapper)).toBe(true)

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.classes()).not.toContain('active')
    expect(panelShown(wrapper)).toBe(false)
  })

  it('keeps its own icon whichever view shows, not the MAP or GLOBE icon', async () => {
    const wrapper = mountMenu()
    const iconMarkup = () => wrapper.get('#space-view-btn svg').html()
    const mapIcon = wrapper.get('#space-view-map-btn svg').html()
    const globeIcon = wrapper.get('#space-view-globe-btn svg').html()
    const flatMapIcon = iconMarkup()
    expect(flatMapIcon).not.toBe(mapIcon)
    expect(flatMapIcon).not.toBe(globeIcon)

    useSpaceStore().setViewMode('3d')
    await nextTick()
    expect(iconMarkup()).toBe(flatMapIcon)
  })

  it('names the view now showing, for screen readers', async () => {
    const wrapper = mountMenu()
    expect(wrapper.get('#space-view-btn').attributes('aria-label')).toBe('View: map')
    useSpaceStore().setViewMode('3d')
    await nextTick()
    expect(wrapper.get('#space-view-btn').attributes('aria-label')).toBe('View: globe')
  })
})

describe('SpaceViewMenu panel', () => {
  it('starts on the flat map when no view has been used before', () => {
    const wrapper = mountMenu()
    expect(useSpaceStore().viewMode).toBe('2d')
    expect(wrapper.get('#space-view-map-btn').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('#space-view-globe-btn').attributes('aria-pressed')).toBe('false')
  })

  it('reopens in the view used last', () => {
    localStorage.setItem(VIEW_MODE_KEY, JSON.stringify('3d'))
    const wrapper = mountMenu()
    expect(wrapper.get('#space-view-globe-btn').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('#space-view-btn').attributes('aria-label')).toBe('View: globe')
    expect(wrapper.find('#space-globe-rotate-btn').exists()).toBe(true)
  })

  it('switches the view, saves it for next time, and stays open', async () => {
    const wrapper = mountMenu()
    await wrapper.get('#space-view-btn').trigger('click')
    await wrapper.get('#space-view-globe-btn').trigger('click')
    expect(useSpaceStore().viewMode).toBe('3d')
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBe(JSON.stringify('3d'))
    expect(panelShown(wrapper)).toBe(true)

    await wrapper.get('#space-view-map-btn').trigger('click')
    expect(useSpaceStore().viewMode).toBe('2d')
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBe(JSON.stringify('2d'))
  })

  it('offers AUTO-ROTATE only while the globe shows, after MAP and GLOBE', async () => {
    const wrapper = mountMenu()
    expect(wrapper.find('#space-globe-rotate-btn').exists()).toBe(false)

    useSpaceStore().setViewMode('3d')
    await nextTick()
    const ids = wrapper
      .get('#space-view-panel')
      .findAll('button')
      .map((button) => button.attributes('id'))
    expect(ids).toEqual(['space-view-map-btn', 'space-view-globe-btn', 'space-globe-rotate-btn'])

    useSpaceStore().setViewMode('2d')
    await nextTick()
    expect(wrapper.find('#space-globe-rotate-btn').exists()).toBe(false)
  })

  it('toggles auto-rotate on and off from the panel', async () => {
    useSpaceStore().setViewMode('3d')
    const wrapper = mountMenu()
    const store = useSpaceStore()
    expect(store.globeAutoRotate).toBe(false)
    await wrapper.get('#space-globe-rotate-btn').trigger('click')
    expect(store.globeAutoRotate).toBe(true)
    expect(wrapper.get('#space-globe-rotate-btn').attributes('aria-pressed')).toBe('true')
    await wrapper.get('#space-globe-rotate-btn').trigger('click')
    expect(store.globeAutoRotate).toBe(false)
  })

  it('has no axe violations while open on the globe', async () => {
    useSpaceStore().setViewMode('3d')
    const wrapper = mountMenu()
    await wrapper.get('#space-view-btn').trigger('click')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
