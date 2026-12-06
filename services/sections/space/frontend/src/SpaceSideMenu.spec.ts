import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'

// useUserLocation is mocked so tests drive the location-active state directly.
const shared = vi.hoisted(() => ({
  locationRef: null as { value: { lon: number; lat: number } | null } | null,
}))

vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref } = await import('vue')
  const location = ref<{ lon: number; lat: number } | null>(null)
  shared.locationRef = location as unknown as { value: { lon: number; lat: number } | null }
  return { useUserLocation: () => ({ location }) }
})

import SpaceSideMenu from './SpaceSideMenu.vue'
import { useSpaceStore } from './stores/space'
import { useBasemapStore } from '@sentinel/shell-api/stores/basemap'
import { useAppStore } from '@sentinel/shell-api/stores/app'

// Map-control stubs the menu delegates to.
function makeControls() {
  return {
    map: { zoomIn: vi.fn(), zoomOut: vi.fn() },
    satellite: { toggleTrack: vi.fn(), toggleFootprint: vi.fn() },
    daynight: { toggleDaynight: vi.fn() },
    names: { handleClickPublic: vi.fn() },
  }
}

// Build a SpaceMap-like proxy. `getMap` can be forced to null to exercise the
// inner optional-chaining branch on the zoom buttons.
function makeMapProxy(controls: ReturnType<typeof makeControls>, mapPresent = true) {
  return {
    current: {
      getMap: () => (mapPresent ? controls.map : null),
      getSatelliteControl: () => controls.satellite,
      getDaynightControl: () => controls.daynight,
      getNamesControl: () => controls.names,
    },
  }
}

function mountMenu(mapRef: unknown) {
  // The real prop type is the markRaw SpaceMap proxy; the stubs above stand in
  // for it, so cast through the component's expected prop shape.
  return mount(SpaceSideMenu, {
    props: { mapRef } as unknown as InstanceType<typeof SpaceSideMenu>['$props'],
  })
}

let spaceStore: ReturnType<typeof useSpaceStore>
let basemapStore: ReturnType<typeof useBasemapStore>

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  spaceStore = useSpaceStore()
  basemapStore = useBasemapStore()
  if (shared.locationRef) shared.locationRef.value = null
  localStorage.clear()
})

describe('SpaceSideMenu rail', () => {
  it('renders the rail controls and groups the overlays into the MAP LAYERS accordion', () => {
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    expect(wrapper.find('#space-side-menu').exists()).toBe(true)
    // No expand/collapse toggle on the rail.
    expect(wrapper.find('#space-side-menu-toggle').exists()).toBe(false)
    // Top-level rail buttons.
    for (const label of ['ZOOM IN', 'ZOOM OUT', 'GO TO MY LOCATION', 'VIEW', 'MAP LAYERS']) {
      const button = wrapper.find(`button[data-tooltip="${label}"]`)
      expect(button.exists()).toBe(true)
      expect(button.attributes('aria-label')).toBeTruthy()
    }
    // The satellite overlays live inside the MAP LAYERS accordion panel.
    for (const label of ['GROUND TRACK', 'FOOTPRINT', 'DAY / NIGHT', 'LOCATION NAMES']) {
      const subButton = wrapper.find(`#space-layers-panel button[data-tooltip="${label}"]`)
      expect(subButton.exists()).toBe(true)
      expect(subButton.attributes('aria-label')).toBeTruthy()
    }
  })

  it('collapses the rail when the app store hides the side menu', async () => {
    // The collapsed modifier class now lives on the shared IconRail shell
    // (icon-rail--collapsed), not a space-specific class name.
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    const appStore = useAppStore()
    expect(wrapper.find('#space-side-menu').classes()).not.toContain('icon-rail--collapsed')
    appStore.toggleSideMenu()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#space-side-menu').classes()).toContain('icon-rail--collapsed')
  })

  it('expands the MAP LAYERS accordion on click and highlights the button while open', async () => {
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    const button = wrapper.find('#space-layers-btn')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.classes()).not.toContain('active')

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(button.classes()).toContain('active')

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.classes()).not.toContain('active')
  })
})

describe('SpaceSideMenu zoom buttons', () => {
  it('zooms the map in and out via the live map instance', async () => {
    const controls = makeControls()
    const wrapper = mountMenu(makeMapProxy(controls))
    await wrapper.find('button[aria-label="Zoom in"]').trigger('click')
    await wrapper.find('button[aria-label="Zoom out"]').trigger('click')
    expect(controls.map.zoomIn).toHaveBeenCalledTimes(1)
    expect(controls.map.zoomOut).toHaveBeenCalledTimes(1)
  })

  it('is a no-op when the map instance is not yet available', async () => {
    const controls = makeControls()
    const wrapper = mountMenu(makeMapProxy(controls, false))
    await wrapper.find('button[aria-label="Zoom in"]').trigger('click')
    expect(controls.map.zoomIn).not.toHaveBeenCalled()
  })

  it('is a no-op when there is no map ref at all', async () => {
    const wrapper = mountMenu({ current: null })
    await expect(
      wrapper.find('button[aria-label="Zoom in"]').trigger('click'),
    ).resolves.toBeUndefined()
  })
})

describe('SpaceSideMenu location button', () => {
  it('is inactive without a fix and active with one', async () => {
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    const button = wrapper.find('button[aria-label="Go to my location"]')
    expect(button.classes()).not.toContain('active')

    shared.locationRef!.value = { lon: 1, lat: 2 }
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button[aria-label="Go to my location"]').classes()).toContain('active')
  })

  it('dispatches space-go-to-location when clicked', async () => {
    const handler = vi.fn()
    document.addEventListener('space-go-to-location', handler)
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    await wrapper.find('button[aria-label="Go to my location"]').trigger('click')
    expect(handler).toHaveBeenCalledTimes(1)
    document.removeEventListener('space-go-to-location', handler)
  })
})

describe('SpaceSideMenu overlay toggles', () => {
  it('delegates ground-track, footprint, day/night and locations to their controls', async () => {
    const controls = makeControls()
    const wrapper = mountMenu(makeMapProxy(controls))

    await wrapper.find('button[data-tooltip="GROUND TRACK"]').trigger('click')
    await wrapper.find('button[data-tooltip="FOOTPRINT"]').trigger('click')
    await wrapper.find('button[data-tooltip="DAY / NIGHT"]').trigger('click')
    await wrapper.find('button[data-tooltip="LOCATION NAMES"]').trigger('click')

    expect(controls.satellite.toggleTrack).toHaveBeenCalledTimes(1)
    expect(controls.satellite.toggleFootprint).toHaveBeenCalledTimes(1)
    expect(controls.daynight.toggleDaynight).toHaveBeenCalledTimes(1)
    expect(controls.names.handleClickPublic).toHaveBeenCalledTimes(1)
  })

  it('is a no-op for every overlay toggle when no map ref is present', async () => {
    const wrapper = mountMenu({ current: null })
    await wrapper.find('button[data-tooltip="GROUND TRACK"]').trigger('click')
    await wrapper.find('button[data-tooltip="FOOTPRINT"]').trigger('click')
    await wrapper.find('button[data-tooltip="DAY / NIGHT"]').trigger('click')
    await expect(
      wrapper.find('button[data-tooltip="LOCATION NAMES"]').trigger('click'),
    ).resolves.toBeUndefined()
  })

  it('reflects each overlay active state from the store', () => {
    spaceStore.overlayStates.groundTrack = true
    spaceStore.overlayStates.footprint = false
    spaceStore.overlayStates.daynight = true
    basemapStore.layers.names = false
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    expect(wrapper.find('button[data-tooltip="GROUND TRACK"]').classes()).toContain('active')
    expect(wrapper.find('button[data-tooltip="FOOTPRINT"]').classes()).not.toContain('active')
    expect(wrapper.find('button[data-tooltip="DAY / NIGHT"]').classes()).toContain('active')
    expect(wrapper.find('button[data-tooltip="LOCATION NAMES"]').classes()).not.toContain('active')
  })
})

describe('SpaceSideMenu accessibility', () => {
  describe('3D globe', () => {
    function makeGlobe() {
      return { zoomIn: vi.fn(), zoomOut: vi.fn(), goHome: vi.fn(), flyToSatellite: vi.fn() }
    }

    function mountWithGlobe(globe: ReturnType<typeof makeGlobe> | null) {
      const controls = makeControls()
      const wrapper = mount(SpaceSideMenu, {
        props: {
          mapRef: makeMapProxy(controls),
          globeRef: { current: globe },
        } as unknown as InstanceType<typeof SpaceSideMenu>['$props'],
      })
      return { wrapper, controls }
    }

    it('switches between the flat map and the globe from the rail', async () => {
      const { wrapper } = mountWithGlobe(null)
      await wrapper.get('#space-view-globe-btn').trigger('click')
      expect(spaceStore.viewMode).toBe('3d')
      await wrapper.get('#space-view-map-btn').trigger('click')
      expect(spaceStore.viewMode).toBe('2d')
    })

    it('offers AUTO-ROTATE only while the globe shows, and toggles it', async () => {
      const { wrapper } = mountWithGlobe(makeGlobe())
      expect(wrapper.find('#space-globe-rotate-btn').exists()).toBe(false)
      spaceStore.setViewMode('3d')
      await nextTick()
      await wrapper.get('#space-globe-rotate-btn').trigger('click')
      expect(spaceStore.globeAutoRotate).toBe(true)
    })

    it('groups MAP, GLOBE and AUTO-ROTATE under one VIEW button, placed before MAP LAYERS', async () => {
      const { wrapper } = mountWithGlobe(makeGlobe())
      spaceStore.setViewMode('3d')
      await nextTick()
      const viewPanel = wrapper.get('#space-view-panel')
      expect(viewPanel.classes()).toContain('icon-rail-sub-panel')
      expect(viewPanel.findAll('button').map((button) => button.attributes('id'))).toEqual([
        'space-view-map-btn',
        'space-view-globe-btn',
        'space-globe-rotate-btn',
      ])
      // No view button is left loose on the rail outside the VIEW panel.
      const railChildren = Array.from(wrapper.get('#space-side-menu').element.children)
      const viewButton = wrapper.get('#space-view-btn').element
      expect(railChildren.indexOf(viewPanel.element)).toBe(railChildren.indexOf(viewButton) + 1)
      expect(railChildren.indexOf(viewButton)).toBeLessThan(
        railChildren.indexOf(wrapper.get('#space-layers-btn').element),
      )
    })

    it('sends zoom and go-to-location to the globe while it shows', async () => {
      const globe = makeGlobe()
      const { wrapper, controls } = mountWithGlobe(globe)
      spaceStore.setViewMode('3d')
      await nextTick()
      const dispatched = vi.fn()
      document.addEventListener('space-go-to-location', dispatched)
      await wrapper.get('button[aria-label="Zoom in"]').trigger('click')
      await wrapper.get('button[aria-label="Zoom out"]').trigger('click')
      await wrapper.get('button[aria-label="Go to my location"]').trigger('click')
      document.removeEventListener('space-go-to-location', dispatched)
      expect(globe.zoomIn).toHaveBeenCalled()
      expect(globe.zoomOut).toHaveBeenCalled()
      expect(globe.goHome).toHaveBeenCalled()
      expect(dispatched).not.toHaveBeenCalled()
      expect(controls.map.zoomIn).not.toHaveBeenCalled()
    })

    it('falls back to the flat map in 3D until the globe is up, or with no globe ref', async () => {
      const { wrapper, controls } = mountWithGlobe(null)
      spaceStore.setViewMode('3d')
      await nextTick()
      await wrapper.get('button[aria-label="Zoom in"]').trigger('click')
      expect(controls.map.zoomIn).toHaveBeenCalled()
      const noRef = mountMenu(makeMapProxy(controls))
      await noRef.get('button[aria-label="Zoom out"]').trigger('click')
      expect(controls.map.zoomOut).toHaveBeenCalled()
    })
  })

  it('has no axe violations', async () => {
    const wrapper = mountMenu(makeMapProxy(makeControls()))
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
