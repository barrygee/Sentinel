import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BackSide,
  type Material,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene as ThreeScene,
  SphereGeometry,
  Texture,
} from 'three'
import {
  encodeNaturalEarth,
  fakeContext,
  stubCanvasContext,
  stubDeviceSize,
} from '../testing/globeDoubles'
import { MAX_DISTANCE } from './cameraController'
import { GLOBE_RADIUS, sublunarPoint, vectorToLatLon } from './geo'
import { EARTH_RADIUS_KM, type GlobeSatellite } from './globeSatellite'
import { STAR_SHELL_RADIUS } from './starField'
import { decodeNaturalEarthSet, type NaturalEarthSet } from './naturalEarth'

// jsdom has no WebGL: a renderer that records what it is asked to do. Each
// test can make the first few constructions fail, as a browser short of
// contexts does.
const renderer = vi.hoisted(() => ({ failures: 0, instances: [] as unknown[] }))
vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>()
  class FakeWebGLRenderer {
    capabilities = { getMaxAnisotropy: () => 8, maxTextureSize: 8192 }
    outputColorSpace = ''
    setPixelRatio = vi.fn()
    setClearColor = vi.fn()
    setSize = vi.fn()
    render = vi.fn()
    dispose = vi.fn()
    forceContextLoss = vi.fn()
    constructor(public readonly parameters: unknown) {
      if (renderer.failures > 0) {
        renderer.failures--
        throw new Error('no WebGL context')
      }
      renderer.instances.push(this)
    }
  }
  return { ...three, WebGLRenderer: FakeWebGLRenderer }
})

const loadGlobalSet = vi.hoisted(() => vi.fn())
vi.mock('./naturalEarth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./naturalEarth')>()),
  loadGlobalSet,
}))
// Counts the UK patches built, so a test can see NIGHT leave it out.
const ukPatch = vi.hoisted(() => ({ built: 0 }))
vi.mock('./ukDetailPatch', async () => {
  const three = await import('three')
  return {
    createUkDetailPatch: () => {
      ukPatch.built++
      return new three.Mesh(new three.SphereGeometry(1), new three.MeshBasicMaterial())
    },
  }
})

const { GlobeScene } = await import('./globeScene')
type Scene = NonNullable<ReturnType<typeof GlobeScene.create>>

interface FakeRenderer {
  parameters: { antialias?: boolean; powerPreference?: string }
  setPixelRatio: ReturnType<typeof vi.fn>
  setClearColor: ReturnType<typeof vi.fn>
  setSize: ReturnType<typeof vi.fn>
  render: ReturnType<typeof vi.fn>
  dispose: ReturnType<typeof vi.fn>
  forceContextLoss: ReturnType<typeof vi.fn>
}

const lastRenderer = (): FakeRenderer => renderer.instances.at(-1) as FakeRenderer

// A hand-driven animation frame queue.
let frames: Array<(nowMs: number) => void> = []
let now = 0
function runFrame(atMs: number): void {
  now = atMs
  const due = frames
  frames = []
  for (const callback of due) callback(atMs)
}

function world(): NaturalEarthSet {
  return decodeNaturalEarthSet(encodeNaturalEarth([[0, 0, 10, 0, 10, 10], []], [[0, 0, 5, 5]]))
}

function satellite(overrides: Partial<GlobeSatellite> = {}): GlobeSatellite {
  return {
    noradId: '25544',
    name: 'ISS',
    lat: 10,
    lon: 20,
    altKm: 420,
    velocityKms: 7.66,
    orbits: [],
    path: null,
    active: true,
    ...overrides,
  }
}

let canvas: HTMLCanvasElement
let overlay: HTMLElement
let scenes: Scene[] = []

function create(overrides: Partial<Parameters<typeof GlobeScene.create>[0]> = {}): Scene {
  const scene = GlobeScene.create({
    canvas,
    overlay,
    home: { lat: 51.5, lon: -0.1 },
    reducedMotion: false,
    ...overrides,
  })!
  scenes.push(scene)
  return scene
}

/** Lets the base map's load and its in-between frame finish. */
async function paintMap(scene: Scene): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  runFrame(now)
  await scene.ready
}

beforeEach(() => {
  renderer.failures = 0
  renderer.instances = []
  frames = []
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (callback: (nowMs: number) => void) => {
    frames.push(callback)
    return frames.length
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  stubDeviceSize(false)
  stubCanvasContext()
  loadGlobalSet.mockReset()
  loadGlobalSet.mockResolvedValue(world())
  canvas = document.createElement('canvas')
  overlay = document.createElement('div')
})

afterEach(() => {
  for (const scene of scenes) scene.dispose()
  scenes = []
  vi.unstubAllGlobals()
})

describe('GlobeScene.create', () => {
  it('sets up an sRGB renderer at a capped pixel ratio', () => {
    vi.stubGlobal('devicePixelRatio', 3)
    create()
    expect(lastRenderer().parameters).toEqual({ canvas, antialias: true, stencil: true })
    expect(lastRenderer().setPixelRatio).toHaveBeenCalledWith(1.5)
  })

  it('draws at a ratio of 1 when the browser reports none', () => {
    vi.stubGlobal('devicePixelRatio', 0)
    create()
    expect(lastRenderer().setPixelRatio).toHaveBeenCalledWith(1)
  })

  it('falls back to no antialiasing, then to the low-power GPU, always with a stencil', () => {
    renderer.failures = 2
    create()
    expect(lastRenderer().parameters).toEqual({
      canvas,
      antialias: false,
      stencil: true,
      powerPreference: 'low-power',
    })
  })

  describe('the map style', () => {
    /** The atmosphere: the only back-facing mesh in the scene. */
    const hasAtmosphere = (scene: Scene): boolean => {
      const internals = scene as unknown as { scene: import('three').Scene }
      return internals.scene.children.some(
        (child) => child instanceof Mesh && (child.material as Material).side === BackSide,
      )
    }

    afterEach(() => {
      delete document.documentElement.dataset.mapTheme
    })

    it('draws the dark globe on DARK: dark blue space, the UK patch and the atmosphere', () => {
      ukPatch.built = 0
      const scene = create()
      expect(lastRenderer().setClearColor).toHaveBeenCalledWith(0x0d0f14, 1)
      expect(ukPatch.built).toBe(1)
      expect(hasAtmosphere(scene)).toBe(true)
    })

    it('draws the night globe on NIGHT: black space, no UK patch, no atmosphere', () => {
      document.documentElement.dataset.mapTheme = 'night'
      ukPatch.built = 0
      const scene = create()
      expect(lastRenderer().setClearColor).toHaveBeenCalledWith(0x000000, 1)
      expect(ukPatch.built).toBe(0)
      expect(hasAtmosphere(scene)).toBe(false)
    })
  })

  it('gives up when no WebGL context can be had', () => {
    renderer.failures = 3
    expect(GlobeScene.create({ canvas, overlay, home: null, reducedMotion: false })).toBeNull()
  })
})

describe('GlobeScene', () => {
  it('paints the base map, then the polar caps and the sharp patch', async () => {
    const scene = create()
    await paintMap(scene)
    scene.resize(800, 600)
    scene.start()
    runFrame(16)
    expect(lastRenderer().render).toHaveBeenCalled()
  })

  it('stops after the base map when disposed while it loads', async () => {
    let resolve!: (set: NaturalEarthSet) => void
    loadGlobalSet.mockReturnValue(new Promise((done) => (resolve = done)))
    const scene = create()
    scene.dispose()
    resolve(world())
    await scene.ready
    expect(lastRenderer().render).not.toHaveBeenCalled()
  })

  it('stops before the polar caps when disposed during the in-between frame', async () => {
    const scene = create()
    await Promise.resolve()
    await Promise.resolve()
    scene.dispose()
    runFrame(0)
    await scene.ready
    expect(frames).toEqual([])
  })

  it('leaves the globe blank when the base map can’t be painted', async () => {
    stubCanvasContext(fakeContext(0))
    const scene = create()
    await paintMap(scene)
    scene.resize(800, 600)
    scene.start()
    runFrame(16)
    expect(lastRenderer().render).toHaveBeenCalled()
  })

  it('ignores a resize to nothing', () => {
    const scene = create()
    scene.resize(0, 600)
    expect(lastRenderer().setSize).not.toHaveBeenCalled()
    scene.resize(800, 600)
    expect(lastRenderer().setSize).toHaveBeenCalledWith(800, 600, false)
    // Only the first resize snaps the camera; later ones let it glide.
    scene.controller.goal.lat = 0
    scene.resize(1024, 768)
    expect(scene.controller.view.lat).toBeCloseTo(51.5)
  })

  it('starts over home and keeps following the home until the viewer moves', () => {
    const scene = create()
    scene.resize(800, 600)
    expect(scene.controller.view.lat).toBeCloseTo(51.5)
    scene.setHome({ lat: 10, lon: 10 })
    expect(scene.controller.goal.lat).toBeCloseTo(10)
    scene.setHome(null)
    // No location: the North Atlantic start view.
    expect(scene.controller.goal.lat).toBeCloseTo(40)
  })

  it('starts over the North Atlantic with no location', () => {
    const scene = create({ home: null })
    scene.resize(800, 600)
    expect(scene.controller.view).toMatchObject({ lat: 40, lon: -10 })
  })

  describe('view insets', () => {
    /** The scene's camera: where its view offset (the globe's shift) lives. */
    const cameraOf = (scene: Scene) =>
      (scene as unknown as { camera: import('three').PerspectiveCamera }).camera
    /** How far right of the canvas centre the globe is drawn, in CSS pixels. */
    const shiftOf = (scene: Scene) => {
      const view = cameraOf(scene).view
      return view?.enabled ? -view.offsetX : 0
    }

    it('centres the globe in what the chrome leaves, at once before the first draw', () => {
      const scene = create()
      scene.setViewInsets({ left: 400, right: 40 })
      scene.resize(1000, 600)
      expect(shiftOf(scene)).toBe(180)
      expect(cameraOf(scene).view).toMatchObject({ fullWidth: 1000, fullHeight: 600, width: 1000 })
    })

    it('slides to a new centre over the panel’s 200 ms, drawing every frame of it', () => {
      const scene = create()
      scene.resize(1000, 600)
      scene.start()
      runFrame(16)
      scene.setViewInsets({ left: 400, right: 0 })
      expect(shiftOf(scene)).toBe(0)
      const drawnBefore = lastRenderer().render.mock.calls.length
      runFrame(100)
      expect(shiftOf(scene)).toBe(0)
      runFrame(200)
      // Halfway through an ease-in-out is halfway there.
      expect(shiftOf(scene)).toBeCloseTo(100)
      runFrame(300)
      expect(shiftOf(scene)).toBe(200)
      expect(lastRenderer().render.mock.calls.length).toBe(drawnBefore + 3)
    })

    it('jumps with reduced motion', () => {
      const scene = create({ reducedMotion: true })
      scene.resize(1000, 600)
      scene.setViewInsets({ left: 0, right: 100 })
      expect(shiftOf(scene)).toBe(-50)
    })

    it('clears the offset when nothing covers the globe, and treats negative cover as none', () => {
      const scene = create()
      scene.setViewInsets({ left: 300, right: 0 })
      scene.resize(1000, 600)
      expect(cameraOf(scene).view?.enabled).toBe(true)
      scene.setViewInsets({ left: -20, right: -5 })
      scene.start()
      runFrame(16)
      runFrame(300)
      expect(cameraOf(scene).view?.enabled).toBe(false)
      expect(shiftOf(scene)).toBe(0)
    })

    it('fits the start view to the width left uncovered', () => {
      const scene = create()
      scene.resize(1000, 600)
      const fullWidth = scene.controller.goal.distance
      scene.setViewInsets({ left: 600, right: 0 })
      expect(scene.controller.goal.distance).toBeGreaterThan(fullWidth)
      // Covering everything still fits a globe rather than dividing by nothing.
      scene.setViewInsets({ left: 1000, right: 100 })
      expect(Number.isFinite(scene.controller.goal.distance)).toBe(true)
    })

    it('does nothing for the same insets again', () => {
      const scene = create()
      scene.resize(1000, 600)
      scene.setViewInsets({ left: 400, right: 0 })
      scene.start()
      runFrame(16)
      runFrame(300)
      const drawn = lastRenderer().render.mock.calls.length
      scene.setViewInsets({ left: 400, right: 0 })
      runFrame(316)
      expect(lastRenderer().render).toHaveBeenCalledTimes(drawn)
      expect(shiftOf(scene)).toBe(200)
    })
  })

  describe('frame loop', () => {
    it('draws every frame while the camera moves, then only once a second when still', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.start()
      // Starting again while running does nothing.
      scene.start()
      runFrame(16)
      expect(lastRenderer().render).toHaveBeenCalledTimes(1)
      runFrame(32)
      expect(lastRenderer().render).toHaveBeenCalledTimes(1)
      scene.zoomIn()
      runFrame(48)
      expect(lastRenderer().render).toHaveBeenCalledTimes(2)
      for (let frame = 4; frame < 400 && scene.controller.isMoving(); frame++) runFrame(frame * 16)
      const drawn = lastRenderer().render.mock.calls.length
      runFrame(now + 16)
      expect(lastRenderer().render).toHaveBeenCalledTimes(drawn)
      runFrame(now + 1100)
      expect(lastRenderer().render).toHaveBeenCalledTimes(drawn + 1)
    })

    it('stops when paused and won’t start once disposed', () => {
      const scene = create()
      scene.start()
      scene.pause()
      runFrame(16)
      expect(lastRenderer().render).not.toHaveBeenCalled()
      scene.dispose()
      scene.start()
      expect(frames).toEqual([])
    })

    it('draws when the satellites, their switches or auto-rotate change', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.start()
      runFrame(16)
      for (const change of [
        () => scene.setSatellites([satellite()]),
        () => scene.setTrackVisible(false),
        () => scene.setTrackOwner('25544'),
        () => scene.setFootprintVisible(false),
        () => scene.setHome({ lat: 1, lon: 1 }),
      ]) {
        // Let any motion from the last change settle first.
        for (let frame = 0; frame < 400; frame++) runFrame(now + 16)
        const drawn = lastRenderer().render.mock.calls.length
        change()
        runFrame(now + 16)
        expect(lastRenderer().render.mock.calls.length).toBeGreaterThan(drawn)
      }
    })

    it('keeps drawing while auto-rotate turns the globe', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.start()
      runFrame(16)
      scene.setAutoRotate(true)
      const lon = scene.controller.view.lon
      for (let frame = 2; frame < 30; frame++) runFrame(frame * 16)
      expect(scene.controller.view.lon).toBeGreaterThan(lon)
      expect(lastRenderer().render.mock.calls.length).toBeGreaterThan(20)
      scene.setAutoRotate(false)
    })

    describe('the Moon', () => {
      afterEach(() => {
        vi.useRealTimers()
      })

      /** The scene and camera the last draw used. */
      function lastDraw(): { drawnScene: ThreeScene; camera: PerspectiveCamera } {
        const [drawnScene, camera] = lastRenderer().render.mock.calls.at(-1) as [
          ThreeScene,
          PerspectiveCamera,
        ]
        return { drawnScene, camera }
      }

      /** The one mesh far beyond geostationary orbit: the Moon. */
      function moonIn(drawnScene: ThreeScene): Mesh {
        const far = drawnScene.children.filter(
          (child) => child instanceof Mesh && child.position.length() > 5000,
        )
        expect(far).toHaveLength(1)
        return far[0] as Mesh
      }

      /** Globe units from Earth's centre to the Moon at `iso`. */
      function moonDistanceAt(iso: string): number {
        return (sublunarPoint(new Date(iso)).distanceKm / EARTH_RADIUS_KM) * GLOBE_RADIUS
      }

      it('is drawn over its real sublunar point, and follows the clock frame by frame', () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-01-03T10:03:00Z'))
        const scene = create()
        scene.resize(800, 600)
        scene.start()
        runFrame(16)
        const moon = moonIn(lastDraw().drawnScene)
        expect(moon.position.length()).toBeCloseTo(moonDistanceAt('2026-01-03T10:03:00Z'), 3)
        expect(vectorToLatLon(moon.position).lat).toBeCloseTo(
          sublunarPoint(new Date('2026-01-03T10:03:00Z')).lat,
          6,
        )

        vi.setSystemTime(new Date('2026-01-03T16:03:00Z'))
        runFrame(now + 1100)
        expect(moon.position.length()).toBeCloseTo(moonDistanceAt('2026-01-03T16:03:00Z'), 3)
        expect(vectorToLatLon(moon.position).lat).toBeCloseTo(
          sublunarPoint(new Date('2026-01-03T16:03:00Z')).lat,
          6,
        )
      })

      it('is placed before the first frame, so it is never drawn at the centre', () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-01-18T19:52:00Z'))
        const scene = create()
        scene.resize(800, 600)
        scene.start()
        runFrame(16)
        expect(moonIn(lastDraw().drawnScene).position.length()).toBeCloseTo(
          moonDistanceAt('2026-01-18T19:52:00Z'),
          3,
        )
      })

      it('sits inside the star shell, and the whole shell inside the far plane from the furthest view', () => {
        const scene = create()
        scene.resize(800, 600)
        scene.start()
        runFrame(16)
        const { drawnScene, camera } = lastDraw()
        // Beyond the Moon at its furthest (406,700 km), so no star draws over it.
        expect(STAR_SHELL_RADIUS).toBeGreaterThan((406_700 / EARTH_RADIUS_KM) * GLOBE_RADIUS)
        expect(moonIn(drawnScene).position.length()).toBeLessThan(STAR_SHELL_RADIUS)
        expect(camera.far).toBeGreaterThan(STAR_SHELL_RADIUS + MAX_DISTANCE)
      })
    })

    it('feeds the sharp patch the settled view once the map is painted', async () => {
      const scene = create()
      await paintMap(scene)
      scene.resize(800, 600)
      scene.flyToSatellite('none')
      scene.start()
      // Close in and settled: the patch samples the view and draws.
      scene.controller.goal.distance = 200
      scene.controller.jumpToGoal()
      runFrame(16)
      runFrame(400)
      expect(lastRenderer().render).toHaveBeenCalled()
    })

    it('reserves the home marker’s place when home is in view, and none without a home', () => {
      const withHome = create()
      withHome.resize(800, 600)
      withHome.start()
      runFrame(16)
      expect(overlay.querySelector('.globe-home-marker')!.classList).not.toContain(
        'globe-overlay--hidden',
      )
      const without = create({ home: null })
      without.resize(800, 600)
      without.start()
      runFrame(32)
      expect(lastRenderer().render).toHaveBeenCalled()
    })
  })

  describe('satellites', () => {
    it('flies to a drawn satellite, far enough out to see a high one', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.setSatellites([satellite(), satellite({ noradId: '2', altKm: 35786, active: false })])
      expect(scene.flyToSatellite('25544')).toBe(true)
      expect(scene.controller.goal.lat).toBeCloseTo(10)
      expect(scene.controller.goal.lon).toBeCloseTo(20)
      expect(scene.flyToSatellite('2')).toBe(true)
      expect(scene.controller.goal.distance).toBeGreaterThan(1000)
    })

    it('flies to a satellite as soon as it is drawn when asked before', () => {
      const scene = create()
      scene.resize(800, 600)
      expect(scene.flyToSatellite('25544')).toBe(false)
      scene.setSatellites([satellite()])
      expect(scene.controller.goal.lat).toBeCloseTo(10)
      expect(scene.controller.goal.lon).toBeCloseTo(20)
    })

    it('forgets a waiting fly-to on going home', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.flyToSatellite('25544')
      scene.goHome()
      scene.setSatellites([satellite()])
      expect(scene.controller.goal.lat).toBeCloseTo(51.5)
    })

    it('keeps the camera over a followed satellite every frame', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.follow('25544')
      scene.start()
      scene.controller.goal.lat = 0
      runFrame(16)
      expect(scene.controller.goal.lat).toBeCloseTo(10)
    })

    it('does not follow while the viewer drags, or a satellite no longer drawn', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.follow('25544')
      scene.start()
      scene.controller.dragging = true
      scene.controller.goal.lat = 0
      runFrame(16)
      expect(scene.controller.goal.lat).toBe(0)
      scene.controller.dragging = false
      scene.setSatellites([])
      runFrame(32)
      expect(scene.controller.goal.lat).toBe(0)
    })

    it('stops following on null and on going home', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.follow('25544')
      scene.follow(null)
      scene.start()
      scene.controller.goal.lat = 0
      runFrame(16)
      expect(scene.controller.goal.lat).toBe(0)
      scene.follow('25544')
      scene.goHome()
      runFrame(32)
      expect(scene.controller.goal.lat).toBeCloseTo(51.5)
    })
  })

  describe('pointer', () => {
    function pointer(type: string, kind: 'mouse' | 'touch' = 'mouse'): Event {
      const event = new Event(type)
      Object.assign(event, { clientX: 400, clientY: 300, pointerId: 1, pointerType: kind })
      return event
    }

    beforeEach(() => {
      canvas.setPointerCapture = vi.fn()
      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0 } as DOMRect)
    })

    it('selects the satellite tapped, or nothing for empty globe', () => {
      const onSelect = vi.fn()
      const scene = create({ onSelect })
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.flyToSatellite('25544')
      // Let the flight there finish.
      while (scene.controller.isMoving()) scene.controller.update(1 / 60, false)
      canvas.dispatchEvent(pointer('pointerdown'))
      canvas.dispatchEvent(pointer('pointerup'))
      expect(onSelect).toHaveBeenLastCalledWith('25544')
      scene.setSatellites([])
      canvas.dispatchEvent(pointer('pointerdown', 'touch'))
      canvas.dispatchEvent(pointer('pointerup', 'touch'))
      expect(onSelect).toHaveBeenLastCalledWith(null)
    })

    it('reports the satellite the pointer is over, and null once it leaves', () => {
      const onHover = vi.fn()
      const scene = create({ onHover })
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.flyToSatellite('25544')
      // Let the flight there finish.
      while (scene.controller.isMoving()) scene.controller.update(1 / 60, false)
      canvas.dispatchEvent(pointer('pointermove'))
      expect(onHover).toHaveBeenLastCalledWith('25544')
      canvas.dispatchEvent(pointer('pointerleave'))
      expect(onHover).toHaveBeenLastCalledWith(null)
      // Over empty space once the satellite has gone.
      scene.setSatellites([])
      canvas.dispatchEvent(pointer('pointermove'))
      expect(onHover).toHaveBeenLastCalledWith(null)
      expect(onHover).toHaveBeenCalledTimes(3)
    })

    it('shows a pointer cursor over a satellite, and works without an onSelect', () => {
      const scene = create()
      scene.resize(800, 600)
      scene.setSatellites([satellite()])
      scene.flyToSatellite('25544')
      // Let the flight there finish.
      while (scene.controller.isMoving()) scene.controller.update(1 / 60, false)
      canvas.dispatchEvent(pointer('pointermove'))
      expect(canvas.classList).toContain('globe-canvas--over-object')
      canvas.dispatchEvent(pointer('pointerleave'))
      expect(canvas.classList).not.toContain('globe-canvas--over-object')
      canvas.dispatchEvent(pointer('pointerdown'))
      expect(() => canvas.dispatchEvent(pointer('pointerup'))).not.toThrow()
    })
  })

  it('zooms with the buttons and handles the globe’s keys', () => {
    const scene = create()
    scene.resize(800, 600)
    const start = scene.controller.goal.distance
    scene.zoomIn()
    expect(scene.controller.goal.distance).toBeLessThan(start)
    scene.zoomOut()
    expect(scene.controller.goal.distance).toBeCloseTo(start)
    expect(scene.handleKey('ArrowUp')).toBe(true)
    expect(scene.handleKey('x')).toBe(false)
  })

  it('keeps the context restorable after a GPU reset', () => {
    create()
    const lost = new Event('webglcontextlost', { cancelable: true })
    canvas.dispatchEvent(lost)
    expect(lost.defaultPrevented).toBe(true)
  })

  it('frees the GPU, the context and the overlays on dispose', async () => {
    const scene = create()
    await paintMap(scene)
    scene.setSatellites([satellite()])
    scene.dispose()
    scenes = scenes.filter((each) => each !== scene)
    expect(lastRenderer().dispose).toHaveBeenCalled()
    expect(lastRenderer().forceContextLoss).toHaveBeenCalled()
    expect(overlay.children).toHaveLength(0)
    const lost = new Event('webglcontextlost', { cancelable: true })
    canvas.dispatchEvent(lost)
    expect(lost.defaultPrevented).toBe(false)
  })

  it('disposes textures held on a material or in its uniforms, and array materials', async () => {
    const scene = create()
    const internals = scene as unknown as { scene: import('three').Scene }
    const mapped = new MeshBasicMaterial({ map: new Texture() })
    const mapDispose = vi.spyOn(mapped.map!, 'dispose')
    const multi = new Mesh(new SphereGeometry(1), [mapped, new MeshBasicMaterial()])
    internals.scene.add(multi, new Points())
    scene.dispose()
    scenes = scenes.filter((each) => each !== scene)
    expect(mapDispose).toHaveBeenCalled()
  })
})
