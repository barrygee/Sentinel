import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import {
  ahead,
  meshHearing,
  meshPacket,
  meshPacketDetail,
  routeStop,
  travelled,
} from '../testing/meshFixtures'
import { MESH_LAYER } from './meshLayerIds'
import { MeshLivePacketsLayer } from './MeshLivePacketsLayer'
import { MESH_PALETTES } from './meshPalette'
import { LEG_DURATION_MS, TRAIL_FADE_MS } from './packetAnimation'

/**
 * Packets moving on the map. What matters: each hop of a packet is drawn once
 * however many observers hear it, uncertain hops only when wanted, nothing
 * runs while there is nothing to draw, and less motion is respected.
 */

const WEST = routeStop('a', [0, 0])
const MIDDLE = routeStop('b', [1, 0])
const EAST = routeStop('c', [2, 0])
const NOWHERE = routeStop('d', null)
const NORTH = routeStop('e', [1, 1])

const oneHop = travelled(WEST, MIDDLE)

let reducedMotion = false

function drawnLayer() {
  const map = new FakeMeshMap()
  const layer = new MeshLivePacketsLayer(map.asMap)
  layer.draw(MESH_PALETTES.dark)
  const trails = () => map.featuresOf(MESH_LAYER.trails)
  const marks = () => map.featuresOf(MESH_LAYER.marks)
  const packets = () => map.featuresOf(MESH_LAYER.packets)
  return { map, layer, trails, marks, packets }
}

describe('MeshLivePacketsLayer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Fake timers start their clock at 0, where the first frame would count as too soon.
    vi.advanceTimersByTime(1_000)
    reducedMotion = false
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('moves a packet along its route, then clears it and stops drawing', () => {
    const { layer, trails, packets } = drawnLayer()
    layer.play(meshPacket('aa', { route: oneHop, type: 'trace' }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(packets()).toHaveLength(1)
    expect(packets()[0]!.properties).toEqual({ image: 'mesh-packet-trace' })
    const [longitude] = (packets()[0]!.geometry as GeoJSON.Point).coordinates
    expect(longitude).toBeGreaterThan(0.4)
    expect(longitude).toBeLessThan(0.6)
    expect(trails()[0]!.properties).toEqual({
      colour: MESH_PALETTES.dark.packets.trace,
      certain: true,
      opacity: 1,
    })

    vi.advanceTimersByTime(LEG_DURATION_MS + TRAIL_FADE_MS)
    expect(trails()).toEqual([])
    expect(packets()).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('redraws thirty times a second at most', () => {
    const { map, layer } = drawnLayer()
    const redraws = vi.spyOn(map.sources, 'set')
    layer.play(meshPacket('aa', { route: travelled(WEST, MIDDLE, EAST) }), true)
    vi.advanceTimersByTime(1_000)
    // Three sources a redraw.
    expect(redraws.mock.calls.length / 3).toBeLessThanOrEqual(31)
    expect(redraws.mock.calls.length / 3).toBeGreaterThan(15)
  })

  it('draws only the hops a second observer adds', () => {
    const { layer, trails, packets } = drawnLayer()
    layer.play(meshPacket('aa', { route: oneHop }), true)
    layer.play(meshPacket('aa', { route: oneHop }), true)
    layer.play(meshPacket('aa', { route: travelled(WEST, MIDDLE, EAST) }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(packets()).toHaveLength(2)
    expect(trails().map(({ geometry }) => (geometry as GeoJSON.LineString).coordinates[0])).toEqual(
      [
        [0, 0],
        [1, 0],
      ],
    )
  })

  it('draws another packet’s hops over the same nodes', () => {
    const { layer, packets } = drawnLayer()
    layer.play(meshPacket('aa', { route: oneHop }), true)
    layer.play(meshPacket('bb', { route: oneHop }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(packets()).toHaveLength(2)
  })

  it('draws uncertain hops only when they are wanted, and no mark in their place', () => {
    const { layer, trails, marks } = drawnLayer()
    layer.play(meshPacket('aa', { route: ahead(WEST, MIDDLE) }), false)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect([...trails(), ...marks()]).toEqual([])

    layer.play(meshPacket('aa', { route: ahead(WEST, MIDDLE) }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(trails()[0]!.properties).toMatchObject({ certain: false })
  })

  it('marks the only place known, once a packet', () => {
    const { layer, marks } = drawnLayer()
    layer.play(meshPacket('aa', { route: travelled(NOWHERE, WEST) }), true)
    layer.play(meshPacket('aa', { route: travelled(NOWHERE, WEST) }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS * 1.5)
    expect(marks()).toHaveLength(1)
    expect(marks()[0]).toMatchObject({
      geometry: { coordinates: [0, 0] },
      properties: { colour: MESH_PALETTES.dark.packets.advert, radius: 18 },
    })
  })

  it('draws nothing for a route with no place known', () => {
    const { layer } = drawnLayer()
    layer.play(meshPacket('aa', { route: travelled(NOWHERE) }), true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('draws nothing while hidden, and drops what was moving', () => {
    const { layer, packets } = drawnLayer()
    layer.play(meshPacket('aa', { route: oneHop }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    layer.setVisible(false)
    expect(vi.getTimerCount()).toBe(0)
    layer.play(meshPacket('bb', { route: oneHop }), true)
    expect(vi.getTimerCount()).toBe(0)

    layer.setVisible(true)
    layer.play(meshPacket('cc', { route: oneHop }), true)
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(packets()).toHaveLength(1)
  })

  it('draws nothing while the page is hidden', () => {
    const { layer } = drawnLayer()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    layer.play(meshPacket('aa', { route: oneHop }), true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps the newest sixty when more are heard at once', () => {
    const { layer, packets } = drawnLayer()
    for (let index = 0; index < 61; index += 1) {
      const type = index === 0 ? 'trace' : 'advert'
      layer.play(meshPacket(`p${index}`, { route: oneHop, type }), true)
    }
    vi.advanceTimersByTime(LEG_DURATION_MS / 2)
    expect(packets()).toHaveLength(60)
    expect(packets().map(({ properties }) => properties!.image)).not.toContain('mesh-packet-trace')
  })

  it('remembers the hops of the last three hundred packets', () => {
    const { layer } = drawnLayer()
    const isDrawnAgain = (hash: string) => {
      layer.stop()
      layer.play(meshPacket(hash, { route: oneHop }), true)
      return vi.getTimerCount() > 0
    }
    for (let index = 0; index < 300; index += 1) {
      layer.play(meshPacket(`p${index}`, { route: oneHop }), true)
    }
    expect(isDrawnAgain('p0')).toBe(false)
    layer.play(meshPacket('p300', { route: oneHop }), true)
    expect(isDrawnAgain('p1')).toBe(false)
    expect(isDrawnAgain('p0')).toBe(true)
  })

  it('shows the whole route at once, with nothing moving, when less motion is asked for', () => {
    reducedMotion = true
    const { layer, trails, packets } = drawnLayer()
    layer.play(meshPacket('aa', { route: travelled(WEST, MIDDLE, EAST) }), true)
    vi.advanceTimersByTime(50)
    expect(trails()).toHaveLength(2)
    expect(packets()).toEqual([])
  })

  describe('replay', () => {
    const heardOn = (...routes: ReturnType<typeof travelled>[]) =>
      meshPacketDetail('aa', {
        type: 'trace',
        hearings: routes.map((route) => meshHearing({ route })),
      })

    it('draws a packet again however often, uncertain hops included', () => {
      const { layer, trails, packets } = drawnLayer()
      layer.play(meshPacket('aa', { route: oneHop }), true)
      layer.stop()
      for (let time = 0; time < 2; time += 1) {
        layer.replay(heardOn(ahead(WEST, MIDDLE)))
        vi.advanceTimersByTime(LEG_DURATION_MS / 2)
        expect(trails()[0]!.properties).toMatchObject({ certain: false })
        expect(packets()[0]!.properties).toEqual({ image: 'mesh-packet-trace' })
        layer.stop()
      }
    })

    it('draws a shared start once, and branches off when the packet gets there', () => {
      const { layer, packets, marks } = drawnLayer()
      layer.replay(heardOn(travelled(WEST, MIDDLE, EAST), travelled(WEST, MIDDLE, NORTH), oneHop))
      vi.advanceTimersByTime(LEG_DURATION_MS / 2)
      expect(packets()).toHaveLength(1)
      expect(marks()).toEqual([])
      vi.advanceTimersByTime(LEG_DURATION_MS)
      const places = packets().map(({ geometry }) => (geometry as GeoJSON.Point).coordinates)
      expect(places).toHaveLength(2)
      expect(places.filter(([, latitude]) => latitude! > 0.1)).toHaveLength(1)
    })

    it('shows every route at once when less motion is asked for', () => {
      reducedMotion = true
      const { layer, trails, packets } = drawnLayer()
      layer.replay(heardOn(travelled(WEST, MIDDLE, EAST), travelled(WEST, MIDDLE, NORTH)))
      vi.advanceTimersByTime(50)
      expect(trails()).toHaveLength(3)
      expect(packets()).toEqual([])
    })

    it('marks one place when it is all that is known', () => {
      const { layer, marks } = drawnLayer()
      layer.replay(heardOn(travelled(NOWHERE), travelled(WEST), travelled(EAST)))
      vi.advanceTimersByTime(LEG_DURATION_MS / 2)
      expect(marks().map(({ geometry }) => (geometry as GeoJSON.Point).coordinates)).toEqual([
        [0, 0],
      ])
    })

    it('draws nothing with no place known, or while hidden', () => {
      const { layer } = drawnLayer()
      layer.replay(heardOn(travelled(NOWHERE)))
      expect(vi.getTimerCount()).toBe(0)
      layer.setVisible(false)
      layer.replay(heardOn(oneHop))
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  it('waits for its layers before drawing a packet', () => {
    const map = new FakeMeshMap()
    const layer = new MeshLivePacketsLayer(map.asMap)
    layer.play(meshPacket('aa', { route: oneHop }), true)
    vi.advanceTimersByTime(50)
    layer.draw(MESH_PALETTES.dark)
    vi.advanceTimersByTime(50)
    expect(map.featuresOf(MESH_LAYER.packets)).toHaveLength(1)
  })
})
