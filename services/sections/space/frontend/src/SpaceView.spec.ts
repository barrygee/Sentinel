import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, enableAutoUnmount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import { axe } from 'jest-axe'

// useUserLocation is mocked so getUserLocation can be driven directly.
const shared = vi.hoisted(() => ({
  locationRef: null as { value: { lon: number; lat: number } | null } | null,
  satControl: null as { value: unknown } | null,
}))

vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref: vueRef } = await import('vue')
  const location = vueRef<{ lon: number; lat: number } | null>(null)
  shared.locationRef = location as unknown as { value: { lon: number; lat: number } | null }
  return { useUserLocation: () => ({ location }) }
})

import SpaceView from './SpaceView.vue'
import { useSpaceStore } from './stores/space'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import type { OfflineMapStatus } from '@sentinel/shell-api/services/offlineMapsApi'

// SpaceMap stub exposing a reactive satelliteControlReactive the parent watches.
const SpaceMapStub = defineComponent({
  name: 'SpaceMap',
  setup(_props, { expose }) {
    const control = ref<unknown>(null)
    shared.satControl = control
    expose({
      get satelliteControlReactive() {
        return control.value
      },
    })
    return () => h('div', { class: 'space-map-stub' })
  },
})

let focusSpy: ReturnType<typeof vi.fn>
let lastGetUserLocation: (() => [number, number] | null) | undefined

const SpaceFilterStub = defineComponent({
  name: 'SpaceFilter',
  props: {
    getUserLocation: { type: Function, default: undefined },
    satelliteControl: { type: Object, default: null },
  },
  setup(props, { expose }) {
    focusSpy = vi.fn()
    lastGetUserLocation = props.getUserLocation as () => [number, number] | null
    expose({ focus: focusSpy })
    return () => h('div', { class: 'space-filter-stub' })
  },
})

// Reads props.mapRef.current so the spaceMapProxy `current` getter is exercised.
/** The globe proxy the rail was handed, read straight off it in the 3D test. */
const railGlobe: { ref: { current: unknown } | null } = { ref: null }

const SpaceSideMenuStub = defineComponent({
  name: 'SpaceSideMenu',
  props: { mapRef: { type: Object, required: true }, globeRef: { type: Object, default: null } },
  setup(props) {
    return () =>
      h(
        'div',
        {
          class: 'side-menu-stub',
          'data-globe-ref': (railGlobe.ref = props.globeRef as { current: unknown } | null) && '',
        },
        [String(!!props.mapRef.current)],
      )
  },
})

const InertStub = defineComponent({ name: 'InertStub', setup: () => () => h('div') })
const NoMapTilesOverlayStub = defineComponent({
  name: 'NoMapTilesOverlay',
  setup: () => () => h('div', { class: 'no-map-tiles-stub' }),
})
const NoUrlOverlayStub = defineComponent({
  name: 'NoUrlOverlay',
  setup: () => () => h('div', { class: 'no-url-stub' }),
})

function teleportTargets(): void {
  const search = document.createElement('div')
  search.id = 'msb-pane-search'
  const passes = document.createElement('div')
  passes.id = 'msb-pane-passes'
  document.body.append(search, passes)
}

function mountView() {
  return mount(SpaceView, {
    global: {
      stubs: {
        SpaceMap: SpaceMapStub,
        SpaceFilter: SpaceFilterStub,
        SpaceSideMenu: SpaceSideMenuStub,
        SpacePasses: InertStub,
        SatInfoPanel: InertStub,
        NoUrlOverlay: NoUrlOverlayStub,
        NoMapTilesOverlay: NoMapTilesOverlayStub,
        SpaceGlobeView: InertStub,
      },
    },
  })
}

enableAutoUnmount(afterEach)

describe('SpaceView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
    if (shared.locationRef) shared.locationRef.value = null
    localStorage.clear()
  })

  describe('teleport targets', () => {
    it('teleports SpaceFilter into the search pane once it exists', () => {
      teleportTargets()
      mountView()
      // useSidebarPaneTarget('search') resolves synchronously since the pane
      // already exists, so the Teleport is active on first render.
      expect(document.querySelector('#msb-pane-search .space-filter-stub')).not.toBeNull()
    })

    it('does not teleport until the sidebar panes appear', () => {
      // No teleportTargets() call: MapSidebar hasn't rendered its panes yet,
      // so both Teleports stay gated off — SpaceFilter never mounts.
      expect(() => mountView()).not.toThrow()
      expect(document.querySelector('.space-filter-stub')).toBeNull()
    })
  })

  describe('satelliteControl watch', () => {
    it('adopts the control once SpaceMap exposes it, then stops watching', async () => {
      teleportTargets()
      const wrapper = mountView()
      const control = { id: 'sat' }
      shared.satControl!.value = control
      await wrapper.vm.$nextTick()
      // Passed down to SpaceFilter via the satellite-control prop (Vue wraps the
      // object in a readonly proxy, so compare by value).
      expect(wrapper.findComponent(SpaceFilterStub).props('satelliteControl')).toEqual(control)

      // Watch has stopped: a later change is not adopted.
      shared.satControl!.value = { id: 'other' }
      await wrapper.vm.$nextTick()
      expect(wrapper.findComponent(SpaceFilterStub).props('satelliteControl')).toEqual({
        id: 'sat',
      })
    })
  })

  describe('getUserLocation prop', () => {
    it('returns null when there is no fix', () => {
      teleportTargets()
      mountView()
      expect(lastGetUserLocation!()).toBeNull()
    })

    it('returns [lon, lat] when a fix is present', () => {
      teleportTargets()
      mountView()
      shared.locationRef!.value = { lon: 5, lat: 9 }
      expect(lastGetUserLocation!()).toEqual([5, 9])
    })
  })

  describe('open-space-search', () => {
    it('focuses the filter on the open-space-search event', () => {
      teleportTargets()
      mountView()
      document.dispatchEvent(new CustomEvent('open-space-search'))
      expect(focusSpy).toHaveBeenCalled()
    })

    it('does not throw when the filter is not teleported yet', () => {
      // No teleport targets → spaceFilterRef stays null; the optional call is a no-op.
      mountView()
      expect(() => document.dispatchEvent(new CustomEvent('open-space-search'))).not.toThrow()
    })
  })

  it('shows the 3D globe over the map in 3D and hands it to the rail', async () => {
    useSpaceStore().setViewMode('3d')
    mountView()
    await nextTick()
    expect(railGlobe.ref!.current).not.toBeNull()
    useSpaceStore().setViewMode('2d')
    await nextTick()
    expect(railGlobe.ref!.current).toBeNull()
  })

  it('has no accessibility violations', async () => {
    teleportTargets()
    const wrapper = mountView()
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })

  it('exposes a single screen-reader heading for the view', () => {
    const wrapper = mountView()
    const heading = wrapper.find('h1')
    expect(heading.exists()).toBe(true)
    expect(heading.classes()).toContain('sr-only')
    expect(heading.text()).toBe('Space — satellite tracking')
  })

  describe('which card covers the map', () => {
    function setBasemapAvailable(available: boolean): void {
      useOfflineMapsStore().status = { basemap_available: available } as OfflineMapStatus
    }

    it('shows the map-tiles card, not the TLE card, on the flat map with no tiles', () => {
      setBasemapAvailable(false)
      useSpaceStore().setViewMode('2d')
      const wrapper = mountView()
      expect(wrapper.find('.no-map-tiles-stub').exists()).toBe(true)
      expect(wrapper.find('.no-url-stub').exists()).toBe(false)
    })

    it('keeps the rail up over the map-tiles card, so VIEW can reach the globe', () => {
      setBasemapAvailable(false)
      useSpaceStore().setViewMode('2d')
      const wrapper = mountView()
      expect(
        wrapper.findComponent(NoMapTilesOverlayStub).attributes('keep-map-chrome'),
      ).toBeDefined()
    })

    it('shows the TLE card on the globe, which needs no tiles', () => {
      setBasemapAvailable(false)
      useSpaceStore().setViewMode('3d')
      const wrapper = mountView()
      expect(wrapper.find('.no-map-tiles-stub').exists()).toBe(false)
      expect(wrapper.find('.no-url-stub').exists()).toBe(true)
    })

    it('shows the TLE card on the flat map once tiles exist', () => {
      setBasemapAvailable(true)
      useSpaceStore().setViewMode('2d')
      const wrapper = mountView()
      expect(wrapper.find('.no-map-tiles-stub').exists()).toBe(false)
      expect(wrapper.find('.no-url-stub').exists()).toBe(true)
    })
  })
})
