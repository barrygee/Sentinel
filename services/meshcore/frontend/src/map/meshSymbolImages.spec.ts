import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import { MESH_PALETTES } from './meshPalette'
import { nodeImageId, packetImageId, putMeshImages } from './meshSymbolImages'
import { MESH_NODE_SYMBOLS, MESH_PACKET_SYMBOLS } from './meshSymbols'

/**
 * The map's images of the symbols. What matters: there is one for every role
 * and kind, in the palette's colours, and a new palette replaces them.
 * jsdom has no canvas, so a stand-in records what is painted.
 */

class FakePath {
  constructor(readonly path: string) {}
}

function fakeContext() {
  let fillStyle = ''
  let strokeStyle = ''
  const painted: Record<string, string> = {}
  return {
    translate: vi.fn(),
    scale: vi.fn(),
    lineJoin: '',
    lineWidth: 0,
    set fillStyle(colour: string) {
      fillStyle = colour
    },
    set strokeStyle(colour: string) {
      strokeStyle = colour
    },
    stroke: () => (painted.outline = strokeStyle),
    fill: ({ path }: FakePath) => Object.assign(painted, { path, fill: fillStyle }),
    getImageData: (_left: number, _top: number, width: number, height: number) => ({
      width,
      height,
      ...painted,
    }),
  }
}

describe('putMeshImages', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => fakeContext() as never,
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('draws every node role in one colour and every packet kind in its own', () => {
    const map = new FakeMeshMap()
    const palette = MESH_PALETTES.dark
    putMeshImages(map.asMap, palette)
    expect(map.images.size).toBe(12)
    // 16 px (nodes) or 14 px (packets) and a 1.5 px outline each side, at twice the size.
    expect(map.images.get(nodeImageId('sensor'))).toEqual({
      width: 38,
      height: 38,
      path: MESH_NODE_SYMBOLS.sensor.path,
      fill: palette.node,
      outline: palette.outline,
    })
    expect(map.images.get(packetImageId('trace'))).toEqual({
      width: 34,
      height: 34,
      path: MESH_PACKET_SYMBOLS.trace.path,
      fill: palette.packets.trace,
      outline: palette.outline,
    })
    expect(map.addImage.mock.calls.every(([, , options]) => options?.pixelRatio === 2)).toBe(true)
  })

  it('replaces the images when the palette changes', () => {
    const map = new FakeMeshMap()
    putMeshImages(map.asMap, MESH_PALETTES.dark)
    putMeshImages(map.asMap, MESH_PALETTES.bright)
    expect(map.images.size).toBe(12)
    expect(map.images.get(nodeImageId('room'))).toMatchObject({ fill: MESH_PALETTES.bright.node })
  })

  it('adds nothing where the browser gives no canvas', () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
    const map = new FakeMeshMap()
    putMeshImages(map.asMap, MESH_PALETTES.dark)
    expect(map.images.size).toBe(0)
  })
})
