import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandSideMenu from './LandSideMenu.vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'

/**
 * The rail now holds map navigation and annotation only: the data layers (APRS,
 * traffic cameras, repeaters) moved to the left sidebar's FILTER sub-tabs and
 * Settings › LAND › Map Layers, and LOCATION NAMES moved to Settings, so the
 * props for those toggles are gone with them.
 */
function makeProps(overrides: Record<string, unknown> = {}) {
  return {
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    goToLocation: vi.fn(),
    toggleRangeRings: vi.fn(),
    rangeRingsActive: false,
    selectGrid: vi.fn(),
    selectedGrid: null,
    userPosition: null,
    locationActive: false,
    ...overrides,
  }
}

function mountMenu(overrides: Record<string, unknown> = {}) {
  const props = makeProps(overrides)
  const wrapper = mount(LandSideMenu, { props })
  return { wrapper, props }
}

/**
 * The accordion panel is shown/hidden with `v-show`, which writes `display`
 * straight onto the element. Reading that inline value is checked rather than
 * VTU's `isVisible()`, whose `getComputedStyle` cascade is unreliable in jsdom
 * once the scoped `display: flex` rule for the panel is in the document.
 */
function panelDisplay(wrapper: ReturnType<typeof mountMenu>['wrapper'], panelId: string): string {
  return (wrapper.find(panelId).element as HTMLElement).style.display
}

describe('LandSideMenu', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('renders every map control with an accessible name', () => {
    const { wrapper } = mountMenu()
    for (const name of ['Zoom in', 'Zoom out', 'Go to my location', 'Map layers', 'Range rings']) {
      expect(wrapper.find(`[aria-label="${name}"]`).exists()).toBe(true)
    }
  })

  // The data-layer buttons were deliberately removed from the rail; assert they
  // are gone so nobody quietly re-adds a second way to switch a layer.
  it('no longer offers the data layers or place names on the rail', () => {
    const { wrapper } = mountMenu()
    for (const name of [
      'Filter stations',
      'APRS stations',
      'Traffic cameras',
      'Location name labels',
    ]) {
      expect(wrapper.find(`[aria-label="${name}"]`).exists()).toBe(false)
    }
  })

  it('is a right-edge rail landmark', () => {
    const { wrapper } = mountMenu()
    const rail = wrapper.find('#land-side-menu')
    expect(rail.exists()).toBe(true)
    expect(rail.attributes('aria-label')).toBe('Land map controls')
  })

  it('orders the rail to match the Air and Space maps', () => {
    const { wrapper } = mountMenu()
    // Only the rail's own buttons, not the ones inside the accordion panel.
    const railLabels = wrapper
      .findAll('#land-side-menu > button')
      .map((button) => button.attributes('aria-label'))
    expect(railLabels).toEqual(['Zoom in', 'Zoom out', 'Go to my location', 'Map layers'])
  })

  it('wires each rail button to its handler', async () => {
    const { wrapper, props } = mountMenu()
    await wrapper.find('[aria-label="Zoom in"]').trigger('click')
    expect(props.zoomIn).toHaveBeenCalledOnce()
    await wrapper.find('[aria-label="Zoom out"]').trigger('click')
    expect(props.zoomOut).toHaveBeenCalledOnce()
    await wrapper.find('[aria-label="Go to my location"]').trigger('click')
    expect(props.goToLocation).toHaveBeenCalledOnce()
  })

  it('wires the range-rings panel button to its handler', async () => {
    const { wrapper, props } = mountMenu()
    await wrapper.find('[aria-label="Range rings"]').trigger('click')
    expect(props.toggleRangeRings).toHaveBeenCalledOnce()
  })

  it('reflects the active (green) state of each prop-driven toggle', () => {
    const { wrapper } = mountMenu({ rangeRingsActive: true, locationActive: true })
    expect(wrapper.find('[aria-label="Range rings"]').classes()).toContain('active')
    expect(wrapper.find('[aria-label="Go to my location"]').classes()).toContain('active')
  })

  it('shows prop-driven toggles as inactive when off', () => {
    const { wrapper } = mountMenu({ rangeRingsActive: false, locationActive: false })
    expect(wrapper.find('[aria-label="Range rings"]').classes()).not.toContain('active')
    expect(wrapper.find('[aria-label="Go to my location"]').classes()).not.toContain('active')
  })

  it('collapses the rail with the app-wide side-menu switch', async () => {
    const appStore = useAppStore()
    const { wrapper } = mountMenu()
    const rail = wrapper.find('#land-side-menu')
    expect(rail.classes()).not.toContain('icon-rail--collapsed')

    appStore.sideMenuOpen = false
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#land-side-menu').classes()).toContain('icon-rail--collapsed')
  })
})

describe('LandSideMenu accordion', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('starts with the MAP LAYERS panel collapsed', () => {
    const { wrapper } = mountMenu()
    expect(wrapper.find('[aria-label="Map layers"]').attributes('aria-expanded')).toBe('false')
    expect(panelDisplay(wrapper, '#land-layers-panel')).toBe('none')
  })

  it('expands and collapses the MAP LAYERS panel on click', async () => {
    const { wrapper } = mountMenu()
    const trigger = wrapper.find('[aria-label="Map layers"]')
    expect(trigger.attributes('aria-controls')).toBe('land-layers-panel')

    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(trigger.classes()).toContain('active')
    expect(panelDisplay(wrapper, '#land-layers-panel')).not.toBe('none')

    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(trigger.classes()).not.toContain('active')
    expect(panelDisplay(wrapper, '#land-layers-panel')).toBe('none')
  })

  it('orders the LAYERS panel range rings, then the GRID menu and its grids', () => {
    const { wrapper } = mountMenu()
    const labels = wrapper
      .findAll('#land-layers-panel button')
      .map((button) => button.attributes('aria-label'))
    expect(labels).toEqual([
      'Range rings',
      'Grid: off',
      'Maidenhead Locator (MH)',
      'British National Grid (BNG), GB only',
      'Military Grid Reference System (MGRS)',
      'United States National Grid (USNG), US only',
      'Global Area Reference System (GARS)',
    ])
  })

  it('wires the GRID menu to its handler, selection and position', async () => {
    const { wrapper, props } = mountMenu({
      selectedGrid: 'maidenhead',
      userPosition: [-0.72, 51.52],
    })
    const gridMenuButton = wrapper.get('#land-grid-btn')
    expect(gridMenuButton.classes()).toContain('active')
    expect(gridMenuButton.attributes('aria-label')).toBe('Grid: Maidenhead Locator (MH)')

    const maidenheadButton = wrapper.get('#land-grid-panel button')
    expect(maidenheadButton.attributes('aria-label')).toBe(
      'Maidenhead Locator (MH), your square IO91pm',
    )
    await maidenheadButton.trigger('click')
    expect(props.selectGrid).toHaveBeenCalledExactlyOnceWith('maidenhead')
  })
})

describe('LandSideMenu accessibility', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('has no accessibility violations while collapsed', async () => {
    const { wrapper } = mountMenu()
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })

  it('has no accessibility violations with the panel expanded', async () => {
    const { wrapper } = mountMenu()
    await wrapper.find('[aria-label="Map layers"]').trigger('click')
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
