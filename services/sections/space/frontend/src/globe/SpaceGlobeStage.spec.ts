// The stage component and the composable that runs the scene for it, with the
// WebGL scene replaced by a recording double.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { useGlobeScene } from '../composables/useGlobeScene'
import type { GlobeSatellite } from './globeSatellite'
import SpaceGlobeStage from './SpaceGlobeStage.vue'

interface FakeScene {
  options: {
    onSelect?: (noradId: string | null) => void
    onHover?: (noradId: string | null) => void
    reducedMotion: boolean
    home: unknown
  }
  ready: Promise<void>
  resolveReady: () => void
  rejectReady: () => void
  [method: string]: unknown
}

const scenes = vi.hoisted(() => ({ created: [] as FakeScene[], unavailable: false }))
vi.mock('./globeScene', () => ({
  GlobeScene: {
    create: vi.fn((options: FakeScene['options']) => {
      if (scenes.unavailable) return null
      let resolveReady!: () => void
      let rejectReady!: () => void
      const ready = new Promise<void>((resolve, reject) => {
        resolveReady = resolve
        rejectReady = reject
      })
      const scene: FakeScene = {
        options,
        ready,
        resolveReady,
        rejectReady,
        setTrackVisible: vi.fn(),
        setTrackOwner: vi.fn(),
        setFootprintVisible: vi.fn(),
        setAutoRotate: vi.fn(),
        setSatellites: vi.fn(),
        follow: vi.fn(),
        setViewInsets: vi.fn(),
        resize: vi.fn(),
        start: vi.fn(),
        pause: vi.fn(),
        setHome: vi.fn(),
        dispose: vi.fn(),
        zoomIn: vi.fn(),
        zoomOut: vi.fn(),
        goHome: vi.fn(),
        handleKey: vi.fn((key: string) => key === 'ArrowUp'),
        flyToSatellite: vi.fn(() => true),
      }
      scenes.created.push(scene)
      return scene
    }),
  },
}))

let resizeCallback: (() => void) | null = null
const observe = vi.fn()
const disconnect = vi.fn()

function satellite(): GlobeSatellite {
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
  }
}

function props(overrides: Record<string, unknown> = {}) {
  return {
    home: { lat: 51.5, lon: -0.1 },
    satellites: [satellite()],
    trackVisible: true,
    trackOwnerNoradId: '25544',
    footprintVisible: false,
    autoRotate: true,
    followedNoradId: null,
    viewInsets: { left: 0, right: 0 },
    ...overrides,
  }
}

let wrapper: VueWrapper | null = null
const lastScene = (): FakeScene => scenes.created.at(-1)!

beforeEach(() => {
  scenes.created = []
  scenes.unavailable = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallback = callback
      }
      observe = observe
      disconnect = disconnect
    },
  )
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false })),
  )
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
})

describe('SpaceGlobeStage', () => {
  it('builds the globe with the current satellites and switches, and starts it', () => {
    wrapper = mount(SpaceGlobeStage, { props: props(), attachTo: document.body })
    const scene = lastScene()
    expect(scene.options.home).toEqual({ lat: 51.5, lon: -0.1 })
    expect(scene.options.reducedMotion).toBe(false)
    expect(scene.setTrackVisible).toHaveBeenCalledWith(true)
    expect(scene.setFootprintVisible).toHaveBeenCalledWith(false)
    expect(scene.setAutoRotate).toHaveBeenCalledWith(true)
    expect(scene.setSatellites).toHaveBeenCalledWith([satellite()])
    expect(scene.follow).toHaveBeenCalledWith(null)
    expect(scene.setViewInsets).toHaveBeenCalledWith({ left: 0, right: 0 })
    expect(scene.resize).toHaveBeenCalled()
    expect(observe).toHaveBeenCalled()
    expect(scene.start).toHaveBeenCalled()
  })

  it('fades in once the map is painted, and reports it', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    expect(wrapper.find('.globe-stage--ready').exists()).toBe(false)
    lastScene().resolveReady()
    await flushPromises()
    expect(wrapper.find('.globe-stage--ready').exists()).toBe(true)
    expect(wrapper.emitted('status-change')).toEqual([['ready']])
  })

  it('shows the globe anyway when the map data fails to load', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    lastScene().rejectReady()
    await flushPromises()
    expect(wrapper.emitted('status-change')).toEqual([['ready']])
  })

  it('reports a browser without WebGL', async () => {
    scenes.unavailable = true
    wrapper = mount(SpaceGlobeStage, { props: props() })
    await nextTick()
    expect(wrapper.emitted('status-change')).toEqual([['unavailable']])
  })

  it('does not start while the tab is hidden, and follows its visibility after', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const scene = lastScene()
    expect(scene.start).not.toHaveBeenCalled()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(scene.pause).toHaveBeenCalled()
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(scene.start).toHaveBeenCalled()
  })

  it('resizes with its element', () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const scene = lastScene()
    vi.mocked(scene.resize as ReturnType<typeof vi.fn>).mockClear()
    resizeCallback!()
    expect(scene.resize).toHaveBeenCalled()
  })

  it('passes every later change on to the globe', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const scene = lastScene()
    const moved = [{ ...satellite(), lat: 5 }]
    await wrapper.setProps({
      home: { lat: 1, lon: 2 },
      satellites: moved,
      trackVisible: false,
      trackOwnerNoradId: '48274',
      footprintVisible: true,
      autoRotate: false,
      followedNoradId: '25544',
      viewInsets: { left: 430, right: 44 },
    })
    expect(scene.setHome).toHaveBeenCalledWith({ lat: 1, lon: 2 })
    expect(scene.setSatellites).toHaveBeenLastCalledWith(moved)
    expect(scene.setTrackVisible).toHaveBeenLastCalledWith(false)
    expect(scene.setTrackOwner).toHaveBeenLastCalledWith('48274')
    expect(scene.setFootprintVisible).toHaveBeenLastCalledWith(true)
    expect(scene.setAutoRotate).toHaveBeenLastCalledWith(false)
    expect(scene.follow).toHaveBeenLastCalledWith('25544')
    expect(scene.setViewInsets).toHaveBeenLastCalledWith({ left: 430, right: 44 })
  })

  it('gives the globe its first track owner as it is built', () => {
    wrapper = mount(SpaceGlobeStage, { props: props({ trackOwnerNoradId: '48274' }) })
    expect(lastScene().setTrackOwner).toHaveBeenCalledWith('48274')
  })

  it('re-emits the satellite the pointer is over, and null when it leaves', () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    lastScene().options.onHover!('25544')
    lastScene().options.onHover!(null)
    expect(wrapper.emitted('hover')).toEqual([['25544'], [null]])
  })

  it('re-emits a picked satellite', () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    lastScene().options.onSelect!('25544')
    expect(wrapper.emitted('select')).toEqual([['25544']])
  })

  it('turns and zooms from the keyboard, leaving modified and unknown keys alone', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const canvas = wrapper.find('canvas')
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true })
    canvas.element.dispatchEvent(arrow)
    expect(arrow.defaultPrevented).toBe(true)
    const other = new KeyboardEvent('keydown', { key: 'x', cancelable: true })
    canvas.element.dispatchEvent(other)
    expect(other.defaultPrevented).toBe(false)
    const withControl = new KeyboardEvent('keydown', {
      key: 'ArrowUp',
      ctrlKey: true,
      cancelable: true,
    })
    canvas.element.dispatchEvent(withControl)
    expect(withControl.defaultPrevented).toBe(false)
    for (const modifier of ['altKey', 'metaKey'] as const) {
      const event = new KeyboardEvent('keydown', { key: 'ArrowUp', [modifier]: true })
      canvas.element.dispatchEvent(event)
    }
    expect(lastScene().handleKey).toHaveBeenCalledTimes(2)
  })

  it('exposes zoom, home and fly-to for the rail', () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const exposed = wrapper.vm as unknown as {
      zoomIn: () => void
      zoomOut: () => void
      goHome: () => void
      flyToSatellite: (noradId: string) => boolean
    }
    exposed.zoomIn()
    exposed.zoomOut()
    exposed.goHome()
    expect(exposed.flyToSatellite('25544')).toBe(true)
    const scene = lastScene()
    expect(scene.zoomIn).toHaveBeenCalled()
    expect(scene.zoomOut).toHaveBeenCalled()
    expect(scene.goHome).toHaveBeenCalled()
  })

  it('frees the globe and stops listening on unmount', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const scene = lastScene()
    wrapper.unmount()
    wrapper = null
    expect(scene.dispose).toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalled()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(scene.start).toHaveBeenCalledTimes(1)
    // A map that finishes loading after unmount changes nothing.
    scene.resolveReady()
    await flushPromises()
  })

  it('ignores a map load that fails after unmount', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props() })
    const scene = lastScene()
    const unmounted = wrapper
    wrapper.unmount()
    wrapper = null
    scene.rejectReady()
    await flushPromises()
    expect(unmounted.emitted('status-change')).toBeUndefined()
  })

  it('has a keyboard-reachable, described canvas and no axe violations', async () => {
    wrapper = mount(SpaceGlobeStage, { props: props(), attachTo: document.body })
    const canvas = wrapper.find('canvas')
    expect(canvas.attributes('tabindex')).toBe('0')
    expect(canvas.attributes('aria-label')).toBe('Satellites on a 3D globe')
    expect(document.getElementById(canvas.attributes('aria-describedby')!)).not.toBeNull()
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('useGlobeScene', () => {
  it('does nothing without its elements, and its controls are safe to call', () => {
    let handle!: ReturnType<typeof useGlobeScene>
    const Host = defineComponent({
      setup() {
        handle = useGlobeScene(ref(null), ref(null), ref(null), {
          satellites: ref([]),
          trackVisible: ref(true),
          trackOwnerNoradId: ref(null),
          footprintVisible: ref(true),
          autoRotate: ref(false),
          followedNoradId: ref(null),
          viewInsets: ref({ left: 0, right: 0 }),
          onSelect: vi.fn(),
          onHover: vi.fn(),
        })
        return () => h('div')
      },
    })
    wrapper = mount(Host)
    expect(scenes.created).toHaveLength(0)
    expect(handle.status.value).toBe('loading')
    handle.zoomIn()
    handle.zoomOut()
    handle.goHome()
    expect(handle.handleKey('ArrowUp')).toBe(false)
    expect(handle.flyToSatellite('25544')).toBe(false)
  })

  it('asks for reduced motion from the system setting', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    )
    wrapper = mount(SpaceGlobeStage, { props: props() })
    expect(lastScene().options.reducedMotion).toBe(true)
  })
})
