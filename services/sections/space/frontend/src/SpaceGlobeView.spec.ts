import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import type { SatelliteControl } from './controls/satellite/SatelliteControl'
import type { MapSatellite } from './composables/useMapSatellites'
import { useSpaceStore } from './stores/space'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

const shared = vi.hoisted(() => ({
  location: null as { value: { lat: number; lon: number } | null } | null,
  stageProps: {} as Record<string, unknown>,
  stage: {
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    goHome: vi.fn(),
    flyToSatellite: vi.fn((_noradId: string) => true),
  },
}))

vi.mock('@sentinel/map-kit/composables/useUserLocation', async () => {
  const { ref: vueRef } = await import('vue')
  const location = vueRef<{ lat: number; lon: number } | null>(null)
  shared.location = location
  return { useUserLocation: () => ({ location }) }
})

// The WebGL stage, replaced by a component that records its props and
// exposes the same controls.
vi.mock('./globe/SpaceGlobeStage.vue', async () => {
  const { defineComponent: define, h: render } = await import('vue')
  return {
    default: define({
      name: 'SpaceGlobeStage',
      props: [
        'home',
        'satellites',
        'trackVisible',
        'trackOwnerNoradId',
        'footprintVisible',
        'autoRotate',
        'followedNoradId',
        'viewInsets',
      ],
      emits: ['status-change', 'select', 'hover'],
      setup(props, { expose }) {
        expose(shared.stage)
        return () => {
          shared.stageProps = { ...props }
          return render('canvas', { 'aria-label': 'Satellites on a 3D globe' })
        }
      },
    }),
  }
})

const { default: SpaceGlobeView } = await import('./SpaceGlobeView.vue')

function satellite(overrides: Partial<MapSatellite> = {}): MapSatellite {
  return {
    noradId: '25544',
    name: 'ISS',
    lat: 0,
    lon: 0,
    altKm: 420,
    velocityKms: 7.66,
    orbits: [],
    path: null,
    active: true,
    groundTrack: { type: 'FeatureCollection', features: [] },
    trackDeg: null,
    footprint: null,
    ...overrides,
  }
}

let wrapper: VueWrapper | null = null
const control = { switchSatellite: vi.fn() }

function mountView(satelliteControl: unknown = control, satellites: MapSatellite[] = []) {
  wrapper = mount(SpaceGlobeView, {
    props: {
      satelliteControl: satelliteControl as SatelliteControl | null,
      satellites,
      trackOwnerNoradId: '25544',
      trackVisible: true,
      footprintVisible: false,
      followedNoradId: '25544',
    },
    attachTo: document.body,
  })
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  shared.location!.value = null
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('SpaceGlobeView', () => {
  it('builds the globe again when the map style changes, so it takes the new palette', async () => {
    mountView()
    const before = wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm
    useThemeStore().setMapTheme('night')
    await nextTick()
    const after = wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm
    expect(after).not.toBe(before)
    // A change elsewhere (a satellite switch) keeps the same globe.
    useSpaceStore().toggleGlobeAutoRotate()
    await nextTick()
    expect(wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm).toBe(after)
  })

  it('hands the stage the live satellites, the switches and the home location', async () => {
    mountView()
    expect(shared.stageProps).toMatchObject({
      home: null,
      trackVisible: true,
      trackOwnerNoradId: '25544',
      footprintVisible: false,
      autoRotate: false,
      followedNoradId: '25544',
    })
    shared.location!.value = { lat: 51.5, lon: -0.1 }
    useSpaceStore().toggleGlobeAutoRotate()
    await nextTick()
    expect(shared.stageProps).toMatchObject({
      home: { lat: 51.5, lon: -0.1 },
      autoRotate: true,
    })
  })

  it('records the satellite the pointer is over, and forgets it when it leaves', () => {
    mountView()
    const store = useSpaceStore()
    const stage = wrapper!.findComponent({ name: 'SpaceGlobeStage' })
    stage.vm.$emit('hover', '48274')
    expect(store.hoveredNoradId).toBe('48274')
    stage.vm.$emit('hover', null)
    expect(store.hoveredNoradId).toBeNull()
  })

  it('only records a hover when it changes, as the pointer moves over one marker', () => {
    mountView()
    const store = useSpaceStore()
    const setHovered = vi.spyOn(store, 'setHoveredSatellite')
    const stage = wrapper!.findComponent({ name: 'SpaceGlobeStage' })
    stage.vm.$emit('hover', '48274')
    stage.vm.$emit('hover', '48274')
    stage.vm.$emit('hover', '48274')
    expect(setHovered).toHaveBeenCalledTimes(1)
  })

  it('forgets the hover on leaving the globe', () => {
    mountView()
    const store = useSpaceStore()
    wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm.$emit('hover', '48274')
    wrapper!.unmount()
    wrapper = null
    expect(store.hoveredNoradId).toBeNull()
  })

  it('hands the stage what the shell covers of the globe', async () => {
    const rail = document.createElement('nav')
    rail.id = 'map-sidebar-rail'
    document.body.append(rail)
    const measured = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return (
          this.id === 'space-globe'
            ? { left: 0, right: 1000, width: 1000 }
            : { left: 0, right: 0, width: 0 }
        ) as DOMRect
      })
    rail.getBoundingClientRect = () => ({ left: 0, right: 44, width: 44 }) as DOMRect
    try {
      mountView()
      await nextTick()
      expect(shared.stageProps).toMatchObject({ viewInsets: { left: 44, right: 0 } })
    } finally {
      rail.remove()
      measured.mockRestore()
    }
  })

  it('flies to a satellite picked anywhere in Space', () => {
    mountView()
    document.dispatchEvent(new CustomEvent('satellite-selected', { detail: { noradId: '48274' } }))
    expect(shared.stage.flyToSatellite).toHaveBeenCalledWith('48274')
  })

  it('ignores a pick event without a satellite', () => {
    mountView()
    document.dispatchEvent(new CustomEvent('satellite-selected', { detail: {} }))
    document.dispatchEvent(new CustomEvent('satellite-selected'))
    expect(shared.stage.flyToSatellite).not.toHaveBeenCalled()
  })

  it('selects a satellite clicked on the globe and flies to it', async () => {
    mountView(control, [satellite(), satellite({ noradId: '2', name: 'CSS', active: false })])
    const stage = wrapper!.findComponent({ name: 'SpaceGlobeStage' })
    stage.vm.$emit('select', '2')
    expect(control.switchSatellite).toHaveBeenCalledWith('2', 'CSS')
    expect(shared.stage.flyToSatellite).toHaveBeenCalledWith('2')
    // The one already selected just flies; empty space and unknown ids do nothing.
    stage.vm.$emit('select', '25544')
    stage.vm.$emit('select', null)
    stage.vm.$emit('select', '999')
    expect(control.switchSatellite).toHaveBeenCalledTimes(1)
    expect(shared.stage.flyToSatellite).toHaveBeenCalledTimes(2)
  })

  it('still flies to a clicked satellite before the map is up', () => {
    mountView(null, [satellite({ noradId: '2', active: false })])
    wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm.$emit('select', '2')
    expect(shared.stage.flyToSatellite).toHaveBeenCalledWith('2')
  })

  it('explains when the browser has no WebGL', async () => {
    mountView()
    expect(wrapper!.text()).not.toContain('WebGL')
    wrapper!.findComponent({ name: 'SpaceGlobeStage' }).vm.$emit('status-change', 'unavailable')
    await nextTick()
    expect(wrapper!.text()).toContain('needs WebGL')
  })

  it('exposes the stage’s zoom, home and fly-to for the rail', () => {
    mountView()
    const exposed = wrapper!.vm as unknown as typeof shared.stage
    exposed.zoomIn()
    exposed.zoomOut()
    exposed.goHome()
    expect(exposed.flyToSatellite('2')).toBe(true)
    expect(shared.stage.zoomIn).toHaveBeenCalled()
    expect(shared.stage.zoomOut).toHaveBeenCalled()
    expect(shared.stage.goHome).toHaveBeenCalled()
  })

  it('answers false for a fly-to once the stage is gone', () => {
    mountView()
    const exposed = wrapper!.vm as unknown as typeof shared.stage
    wrapper!.unmount()
    wrapper = null
    expect(exposed.flyToSatellite('2')).toBe(false)
    expect(shared.stage.flyToSatellite).not.toHaveBeenCalled()
  })

  it('has no axe violations', async () => {
    mountView()
    expect(await axe(wrapper!.element as HTMLElement)).toHaveNoViolations()
  })
})
