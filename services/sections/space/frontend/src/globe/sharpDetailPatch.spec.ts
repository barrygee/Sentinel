import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Mesh, Scene, SphereGeometry } from 'three'
import {
  encodeNaturalEarth,
  fakeContext,
  fakeRenderer,
  stubCanvasContext,
  stubDeviceSize,
  type FakeContext,
} from '../testing/globeDoubles'
import { createSunDirectionUniform } from './dayNightMaterial'
import { decodeNaturalEarthSet, type NaturalEarthSet } from './naturalEarth'
import { SharpDetailPatch, type SharpPatchView, type ViewportSample } from './sharpDetailPatch'

const loadEuropeSet = vi.hoisted(() => vi.fn())
vi.mock('./naturalEarth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./naturalEarth')>()),
  loadEuropeSet,
}))

/** A world with land and a border in the Atlantic (in view) and in the Pacific (not). */
function worldSet(): NaturalEarthSet {
  return decodeNaturalEarthSet(
    encodeNaturalEarth(
      [[-30, 10, -20, 10, -20, 20], [], [150, 10, 160, 10, 160, 20], []],
      [
        [-30, 15, -20, 15],
        [150, 15, 160, 15],
      ],
    ),
  )
}

/** A grid of samples over an extent, every one facing the camera this squarely. */
function grid(
  [west, south, east, north]: [number, number, number, number],
  facing = 1,
): ViewportSample[] {
  const samples: ViewportSample[] = []
  for (let step = 0; step <= 4; step++) {
    samples.push({
      position: {
        lon: west + ((east - west) * step) / 4,
        lat: south + ((north - south) * step) / 4,
      },
      facing,
    })
  }
  return samples
}

function view(samples: ViewportSample[], overrides: Partial<SharpPatchView> = {}): SharpPatchView {
  return {
    settled: true,
    viewDistance: 300,
    pixelsPerDegree: 10,
    sampleViewport: () => samples,
    ...overrides,
  }
}

let scene: Scene
let context: FakeContext

function patch(set = worldSet()): SharpDetailPatch {
  return new SharpDetailPatch(set, fakeRenderer(), createSunDirectionUniform(), scene)
}

const meshOf = (target: Scene): Mesh | undefined =>
  target.children.find((child): child is Mesh => child instanceof Mesh)

/** The [west, south, east, north] the patch's sphere segment covers, in degrees. */
function drawnExtent(mesh: Mesh): number[] {
  const { phiStart, phiLength, thetaStart, thetaLength } = (mesh.geometry as SphereGeometry)
    .parameters
  const degrees = (radians: number): number => (radians * 180) / Math.PI
  return [
    degrees(phiStart) - 180,
    90 - degrees(thetaStart + thetaLength),
    degrees(phiStart + phiLength) - 180,
    90 - degrees(thetaStart),
  ]
}

beforeEach(() => {
  stubDeviceSize(false)
  scene = new Scene()
  context = stubCanvasContext() as FakeContext
  loadEuropeSet.mockReset()
  loadEuropeSet.mockReturnValue(new Promise(() => {}))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SharpDetailPatch', () => {
  it('draws the area in view, with a margin, once the camera settles', () => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30])), 0)
    const mesh = meshOf(scene)!
    expect(mesh.visible).toBe(true)
    const [west, south, east, north] = drawnExtent(mesh)
    expect(west).toBeCloseTo(-30 - 7.5)
    expect(east).toBeCloseTo(-10 + 7.5)
    expect(south).toBeCloseTo(10 - 7.5)
    expect(north).toBeCloseTo(30 + 7.5)
    // Only the Atlantic land and border are in view.
    expect(context.fill).toHaveBeenCalledTimes(1)
    expect(context.stroke).toHaveBeenCalledTimes(1)
  })

  it('sizes its canvas for the device and GPU', () => {
    const widths: number[] = []
    const createElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = createElement(tag)
      if (tag === 'canvas') queueMicrotask(() => widths.push((element as HTMLCanvasElement).width))
      return element
    })
    patch()
    stubDeviceSize(true)
    patch()
    new SharpDetailPatch(worldSet(), fakeRenderer(1024), createSunDirectionUniform(), scene)
    return Promise.resolve().then(() => expect(widths).toEqual([4096, 2048, 1024]))
  })

  it('does nothing while the camera moves or is far out', () => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30]), { settled: false }), 0)
    sharp.update(view(grid([-30, 10, -10, 30]), { viewDistance: 800 }), 1000)
    expect(meshOf(scene)).toBeUndefined()
  })

  it('does nothing without a canvas, or once disposed', () => {
    stubCanvasContext(null)
    const noCanvas = patch()
    noCanvas.update(view(grid([-30, 10, -10, 30])), 0)
    expect(meshOf(scene)).toBeUndefined()
    stubCanvasContext(fakeContext())
    const disposed = patch()
    disposed.dispose()
    disposed.update(view(grid([-30, 10, -10, 30])), 0)
    expect(meshOf(scene)).toBeUndefined()
  })

  it('checks at most every 300 ms once a patch is drawn', () => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30])), 0)
    const sample = vi.fn(() => grid([-60, 10, -40, 30]))
    sharp.update(view([], { sampleViewport: sample }), 100)
    expect(sample).not.toHaveBeenCalled()
    sharp.update(view([], { sampleViewport: sample }), 400)
    expect(sample).toHaveBeenCalled()
  })

  it('keeps the patch while the view stays inside it', () => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30])), 0)
    const geometry = meshOf(scene)!.geometry
    sharp.update(view(grid([-28, 12, -12, 28])), 1000)
    expect(meshOf(scene)!.geometry).toBe(geometry)
  })

  it.each([
    ['west', [-40, 10, -10, 30]],
    ['east', [-30, 10, 0, 30]],
    ['south', [-30, 0, -10, 30]],
    ['north', [-30, 10, -10, 40]],
    ['zoomed in', [-21, 19, -19, 21]],
  ])('redraws when the view moves past its %s edge (or zooms well in)', (_edge, extent) => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30])), 0)
    const mesh = meshOf(scene)!
    const geometry = mesh.geometry
    const dispose = vi.spyOn(geometry, 'dispose')
    sharp.update(view(grid(extent as [number, number, number, number])), 1000)
    expect(mesh.geometry).not.toBe(geometry)
    expect(dispose).toHaveBeenCalled()
    expect(scene.children.filter((child) => child instanceof Mesh)).toHaveLength(1)
  })

  it.each([
    ['nothing in view', []],
    ['a view too wide', grid([-100, 0, 100, 10], 0.95)],
    ['only Arctic ice', grid([0, 70, 20, 80])],
    ['only Antarctic ice', grid([0, -80, 20, -70])],
    ['a sliver at the patch’s latitude limit', grid([0, 73.8, 2, 74])],
    ['a view reaching past -180', grid([-179, 0, -170, 10])],
    ['a view reaching past 180', grid([170, 0, 179, 10])],
  ])('hides for %s', (_case, samples) => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30])), 0)
    sharp.update(view(samples as ViewportSample[]), 1000)
    expect(meshOf(scene)!.visible).toBe(false)
  })

  it('hides before any patch is drawn without failing', () => {
    const sharp = patch()
    sharp.update(view([]), 0)
    expect(meshOf(scene)).toBeUndefined()
  })

  it('narrows a zoomed-out view to the part facing the camera', () => {
    const sharp = patch()
    // A wide rim facing at 0.4, and a tight centre facing squarely.
    const samples = [...grid([-150, -10, 150, 10], 0.4), ...grid([-30, 10, -10, 30], 0.95)]
    sharp.update(view(samples), 0)
    const [west, , east] = drawnExtent(meshOf(scene)!)
    expect(east - west).toBeLessThan(40)
  })

  it('ignores samples facing too far away to count', () => {
    const sharp = patch()
    sharp.update(view(grid([-30, 10, -10, 30], 0.1)), 0)
    expect(meshOf(scene)).toBeUndefined()
  })

  describe('Europe', () => {
    const europeView = grid([-5, 45, 15, 55])

    it('downloads the 10 m set once, then redraws with it', async () => {
      const europe = decodeNaturalEarthSet(encodeNaturalEarth([[0, 50, 10, 50, 10, 52], []], []))
      let resolve!: (set: NaturalEarthSet) => void
      loadEuropeSet.mockReturnValue(new Promise((done) => (resolve = done)))
      const sharp = patch()
      sharp.update(view(europeView), 0)
      sharp.update(view(grid([-40, 40, 20, 60])), 1000)
      expect(loadEuropeSet).toHaveBeenCalledTimes(1)
      vi.mocked(context.fill).mockClear()
      resolve(europe)
      await Promise.resolve()
      await Promise.resolve()
      sharp.update(view(europeView), 2000)
      expect(context.fill).toHaveBeenCalledTimes(1)
      vi.mocked(context.fill).mockClear()
      // Drawn from the downloaded set from now on, with no new download.
      sharp.update(view(grid([-10, 40, 20, 60])), 3000)
      expect(loadEuropeSet).toHaveBeenCalledTimes(1)
    })

    it('stays on the 50 m set when the download fails, and tries again later', async () => {
      loadEuropeSet.mockRejectedValueOnce(new Error('offline'))
      const sharp = patch()
      sharp.update(view(europeView), 0)
      await Promise.resolve()
      await Promise.resolve()
      // Panned west, still inside Europe: a redraw that asks again.
      sharp.update(view(grid([-15, 45, 5, 55])), 1000)
      expect(loadEuropeSet).toHaveBeenCalledTimes(2)
    })

    it('asks once while the download is still on its way', () => {
      const sharp = patch()
      sharp.update(view(europeView), 0)
      sharp.update(view(grid([-15, 45, 5, 55])), 1000)
      expect(loadEuropeSet).toHaveBeenCalledTimes(1)
    })

    it('uses the 50 m set outside Europe', () => {
      const sharp = patch()
      sharp.update(view(grid([-30, 10, -10, 30])), 0)
      expect(loadEuropeSet).not.toHaveBeenCalled()
    })
  })

  it('frees its mesh and texture on dispose, drawn or not', () => {
    const drawn = patch()
    drawn.update(view(grid([-30, 10, -10, 30])), 0)
    const dispose = vi.spyOn(meshOf(scene)!.geometry, 'dispose')
    drawn.dispose()
    expect(dispose).toHaveBeenCalled()
    expect(() => patch().dispose()).not.toThrow()
  })
})
