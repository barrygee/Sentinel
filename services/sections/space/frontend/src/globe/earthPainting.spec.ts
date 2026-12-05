// The base map, polar caps and Natural Earth decoding: everything painted
// onto canvases before it becomes a texture.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CanvasTexture, SRGBColorSpace } from 'three'
import {
  encodeNaturalEarth,
  fakeContext,
  fakeRenderer,
  stubCanvasContext,
  stubDeviceSize,
  type FakeContext,
} from '../testing/globeDoubles'
import { createSunDirectionUniform } from './dayNightMaterial'
import {
  baseMapWidth,
  canvasHasPixels,
  createLayerTexture,
  EARTH_COLOURS,
  earthColours,
  isNightGlobe,
  isSmallDevice,
  NIGHT_EARTH_COLOURS,
  paintWorldCanvas,
  SPACE_COLOUR,
  spaceColour,
} from './earthTexture'
import {
  addRingToPath,
  decodeNaturalEarthSet,
  strokeLine,
  type NaturalEarthSet,
} from './naturalEarth'
import { createPolarCaps } from './polarCaps'

afterEach(() => {
  vi.unstubAllGlobals()
})

/** A tiny world: one land polygon (two rings) and one border line. */
function tinySet(): NaturalEarthSet {
  return decodeNaturalEarthSet(
    encodeNaturalEarth([[0, 0, 10, 0, 10, 10], [2, 2, 4, 2, 4, 4], []], [[0, 0, 5, 5]]),
  )
}

/** A set with Arctic and Antarctic land and borders, for the polar caps. */
function polarSet(): NaturalEarthSet {
  return decodeNaturalEarthSet(
    encodeNaturalEarth(
      [[0, 80, 90, 80, 180, 80], [], [0, -80, 90, -80, 180, -80], [], [0, 0, 1, 0, 1, 1], []],
      [
        [0, 85, 10, 85],
        [0, -85, 10, -85],
        [0, 0, 1, 1],
      ],
    ),
  )
}

describe('decodeNaturalEarthSet', () => {
  it('decodes land polygons, border lines and their bounds', () => {
    const set = tinySet()
    expect(set.land).toHaveLength(1)
    expect(set.land[0]!.rings).toHaveLength(2)
    expect(Array.from(set.land[0]!.rings[0]!)).toEqual([0, 0, 10, 0, 10, 10])
    expect(set.land[0]!.bounds).toEqual([0, 0, 10, 10])
    expect(set.borders).toHaveLength(1)
    expect(set.borders[0]!.bounds).toEqual([0, 0, 5, 5])
  })

  it('treats a zero header in the borders as nothing', () => {
    const set = decodeNaturalEarthSet(encodeNaturalEarth([], [[1, 1, 2, 2], []]))
    expect(set.borders).toHaveLength(1)
  })

  it.each([null, 'text', { land: 'a', bor: 'b' }, { land: 1, bor: 'b', scale: 1 }])(
    'refuses a malformed document (%j)',
    (document) => {
      expect(() => decodeNaturalEarthSet(document)).toThrow(/expected format/)
    },
  )
})

describe('loadGlobalSet / loadEuropeSet', () => {
  async function freshModule() {
    vi.resetModules()
    return import('./naturalEarth')
  }

  it.each(['loadGlobalSet', 'loadEuropeSet'] as const)(
    '%s downloads once and shares the result',
    async (loaderName) => {
      const fetchMock = vi.fn(async () => ({
        ok: true,
        json: async () => encodeNaturalEarth([[0, 0, 1, 1], []], []),
      }))
      vi.stubGlobal('fetch', fetchMock)
      const naturalEarth = await freshModule()
      const first = await naturalEarth[loaderName]()
      const second = await naturalEarth[loaderName]()
      expect(second).toBe(first)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it.each(['loadGlobalSet', 'loadEuropeSet'] as const)(
    '%s forgets a failed download so the next call retries',
    async (loaderName) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 503 })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => encodeNaturalEarth([], []),
        })
      vi.stubGlobal('fetch', fetchMock)
      const naturalEarth = await freshModule()
      await expect(naturalEarth[loaderName]()).rejects.toThrow(/503/)
      await expect(naturalEarth[loaderName]()).resolves.toEqual({ land: [], borders: [] })
      expect(fetchMock).toHaveBeenCalledTimes(2)
    },
  )
})

describe('addRingToPath', () => {
  const identity = (value: number): number => value

  it('traces a ring once when it lies inside the map', () => {
    const context = fakeContext()
    addRingToPath(context, new Float32Array([0, 0, 10, 0, 10, 10]), identity, identity)
    expect(context.moveTo).toHaveBeenCalledTimes(1)
    expect(context.lineTo).toHaveBeenCalledTimes(2)
    expect(context.closePath).toHaveBeenCalledTimes(1)
  })

  it('unwraps a ring crossing the date line both ways and draws its wrapped copy', () => {
    const context = fakeContext()
    // East over the date line, then back west over it.
    addRingToPath(
      context,
      new Float32Array([170, 0, -170, 0, -175, 10, 175, 10]),
      identity,
      identity,
    )
    // The part past 180 is drawn again shifted by -360.
    expect(context.moveTo).toHaveBeenCalledTimes(2)
    expect(context.moveTo).toHaveBeenCalledWith(170, 0)
    expect(context.moveTo).toHaveBeenCalledWith(-190, 0)
  })

  it('closes a ring that circles a pole through that pole', () => {
    for (const [lat, pole] of [
      [80, 90],
      [-80, -90],
    ]) {
      const context = fakeContext()
      const ring: number[] = []
      for (let lon = -170; lon <= 170; lon += 20) ring.push(lon, lat!)
      addRingToPath(context, new Float32Array(ring), identity, identity)
      const lineTargets = vi.mocked(context.lineTo).mock.calls.map((call) => call[1])
      expect(lineTargets).toContain(pole)
    }
  })
})

describe('strokeLine', () => {
  it('strokes an open line through every point', () => {
    const context = fakeContext()
    strokeLine(
      context,
      new Float32Array([0, 0, 1, 1, 2, 2]),
      (lon) => lon,
      (lat) => lat,
    )
    expect(context.beginPath).toHaveBeenCalled()
    expect(context.lineTo).toHaveBeenCalledTimes(2)
    expect(context.stroke).toHaveBeenCalled()
  })
})

describe('isSmallDevice', () => {
  it('is true for a phone-sized screen', () => {
    stubDeviceSize(true)
    expect(isSmallDevice()).toBe(true)
  })

  it('is true for a coarse pointer on a big screen', () => {
    stubDeviceSize(false)
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    )
    expect(isSmallDevice()).toBe(true)
  })

  it('is false for a big screen and a fine pointer', () => {
    stubDeviceSize(false)
    expect(isSmallDevice()).toBe(false)
  })
})

describe('createLayerTexture', () => {
  it('makes an sRGB texture at the GPU’s best anisotropy', () => {
    const texture = createLayerTexture(document.createElement('canvas'), fakeRenderer())
    expect(texture).toBeInstanceOf(CanvasTexture)
    expect(texture.colorSpace).toBe(SRGBColorSpace)
    expect(texture.anisotropy).toBe(8)
  })
})

describe('canvasHasPixels', () => {
  it('is true for an opaque read-back, false for a transparent one', () => {
    expect(canvasHasPixels(fakeContext(255), 8)).toBe(true)
    expect(canvasHasPixels(fakeContext(0), 8)).toBe(false)
  })

  it('is false when reading back throws', () => {
    const context = fakeContext()
    vi.mocked(context.getImageData).mockImplementation(() => {
      throw new Error('tainted')
    })
    expect(canvasHasPixels(context, 8)).toBe(false)
  })
})

describe('paintWorldCanvas', () => {
  it('paints ocean, land and borders onto a 2:1 canvas', () => {
    const context = stubCanvasContext() as FakeContext
    const canvas = paintWorldCanvas(tinySet(), 1024)
    expect(canvas).not.toBeNull()
    expect(canvas!.width).toBe(1024)
    expect(canvas!.height).toBe(512)
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1024, 512)
    expect(context.fill).toHaveBeenCalledWith('evenodd')
    expect(context.stroke).toHaveBeenCalled()
    expect(context.strokeStyle).toBe(EARTH_COLOURS.border)
  })

  it('paints in the night palette on the NIGHT map style', () => {
    document.documentElement.dataset.mapTheme = 'night'
    const context = stubCanvasContext() as FakeContext
    paintWorldCanvas(tinySet(), 1024)
    expect(context.strokeStyle).toBe(NIGHT_EARTH_COLOURS.border)
    delete document.documentElement.dataset.mapTheme
  })

  it('gives up when the browser refuses or cannot back the canvas', () => {
    stubCanvasContext(null)
    expect(paintWorldCanvas(tinySet(), 1024)).toBeNull()
    stubCanvasContext(fakeContext(0))
    expect(paintWorldCanvas(tinySet(), 1024)).toBeNull()
  })
})

describe('baseMapWidth', () => {
  it('is 2048 on a small device and up to 4096 elsewhere, within the GPU’s limit', () => {
    stubDeviceSize(true)
    expect(baseMapWidth(fakeRenderer())).toBe(2048)
    stubDeviceSize(false)
    expect(baseMapWidth(fakeRenderer())).toBe(4096)
    expect(baseMapWidth(fakeRenderer(2048))).toBe(2048)
  })
})

describe('createPolarCaps', () => {
  it('paints a cap for each pole from the land and borders near it', () => {
    stubDeviceSize(false)
    const context = stubCanvasContext() as FakeContext
    const caps = createPolarCaps(polarSet(), fakeRenderer(), createSunDirectionUniform())
    expect(caps).toHaveLength(2)
    // Two polar polygons and two polar borders; the equatorial ones are skipped.
    expect(context.fill).toHaveBeenCalledTimes(2)
    expect(context.stroke).toHaveBeenCalledTimes(2)
    for (const cap of caps) {
      expect(cap.geometry.attributes.uv!.count).toBeGreaterThan(0)
    }
  })

  it('uses smaller canvases on a small device', () => {
    stubDeviceSize(true)
    stubCanvasContext()
    const sizes: number[] = []
    const createElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = createElement(tag)
      if (tag === 'canvas') {
        queueMicrotask(() => sizes.push((element as HTMLCanvasElement).width))
      }
      return element
    })
    createPolarCaps(polarSet(), fakeRenderer(), createSunDirectionUniform())
    return Promise.resolve().then(() => expect(sizes).toEqual([2048, 1024]))
  })

  it('leaves out a cap whose canvas the browser refuses or cannot back', () => {
    stubDeviceSize(false)
    stubCanvasContext(null)
    expect(createPolarCaps(polarSet(), fakeRenderer(), createSunDirectionUniform())).toEqual([])
    stubCanvasContext(fakeContext(0))
    expect(createPolarCaps(polarSet(), fakeRenderer(), createSunDirectionUniform())).toEqual([])
  })
})

describe('the palette for the map style', () => {
  afterEach(() => {
    delete document.documentElement.dataset.mapTheme
  })

  it.each([
    [undefined, false],
    ['dark', false],
    ['light', false],
    ['night', true],
  ] as const)('on map style %s, the night globe is %s', (style, night) => {
    if (style) document.documentElement.dataset.mapTheme = style
    expect(isNightGlobe()).toBe(night)
    expect(earthColours()).toBe(night ? NIGHT_EARTH_COLOURS : EARTH_COLOURS)
    expect(spaceColour()).toBe(night ? 0x000000 : SPACE_COLOUR)
  })

  it('keeps the night sea above black space and the land above the sea', () => {
    // Each grey's lightness, as one channel of #rrggbb.
    const lightness = (colour: string): number => parseInt(colour.slice(1, 3), 16)
    expect(lightness(NIGHT_EARTH_COLOURS.ocean)).toBeGreaterThan(0)
    expect(lightness(NIGHT_EARTH_COLOURS.land)).toBeGreaterThan(
      lightness(NIGHT_EARTH_COLOURS.ocean),
    )
    expect(lightness(NIGHT_EARTH_COLOURS.border)).toBeGreaterThan(
      lightness(NIGHT_EARTH_COLOURS.land),
    )
  })
})
