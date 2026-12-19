/**
 * Test doubles for the 3D globe's specs. jsdom has neither a 2D canvas nor
 * WebGL, so the globe's painting and rendering run against these instead.
 * Not product code (src/testing is outside the coverage gate).
 */
import { vi } from 'vitest'
import type { WebGLRenderer } from 'three'

/** A 2D context whose every method is a spy; `getImageData` reads back `alpha`. */
export type FakeContext = CanvasRenderingContext2D & Record<string, ReturnType<typeof vi.fn>>

/**
 * A fake 2D context. Unknown methods are created on first use as spies, and
 * property writes (fillStyle, lineWidth, …) are kept.
 *
 * @param alpha the alpha `getImageData` reads back: 0 imitates a canvas the
 *   browser could not back.
 */
export function fakeContext(alpha = 255): FakeContext {
  const spies = new Map<PropertyKey, ReturnType<typeof vi.fn>>()
  const values = new Map<PropertyKey, unknown>()
  spies.set(
    'getImageData',
    vi.fn(() => ({ data: new Uint8ClampedArray([0, 0, 0, alpha]) })),
  )
  return new Proxy({} as FakeContext, {
    get(_target, property) {
      if (values.has(property)) return values.get(property)
      if (!spies.has(property)) spies.set(property, vi.fn())
      return spies.get(property)
    },
    set(_target, property, value) {
      values.set(property, value)
      return true
    },
  })
}

/**
 * Makes every `canvas.getContext('2d')` return `context` (null imitates a
 * browser that refuses the canvas).
 */
export function stubCanvasContext(context: FakeContext | null = fakeContext()): FakeContext | null {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as unknown as RenderingContext,
  )
  return context
}

/** The slice of a WebGLRenderer the texture code reads. */
export function fakeRenderer(maxTextureSize = 8192): WebGLRenderer {
  return {
    capabilities: { getMaxAnisotropy: () => 8, maxTextureSize },
  } as unknown as WebGLRenderer
}

/** Makes `isSmallDevice()` answer `small` (screen size plus a coarse pointer). */
export function stubDeviceSize(small: boolean): void {
  vi.stubGlobal('screen', { width: small ? 390 : 1920, height: small ? 844 : 1080 })
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false })),
  )
}

// The Natural Earth test encoder lives with the decoder in map-kit.
export { encodeNaturalEarth } from '@sentinel/map-kit/testing/naturalEarthEncoding'
