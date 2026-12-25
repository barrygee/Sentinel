import { describe, expect, it } from 'vitest'
import type { MeshPacketType } from '../api/meshTypes'
import { MESH_LAYER, MESH_LAYER_IDS } from './meshLayerIds'
import { MESH_PALETTES, type MeshGround } from './meshPalette'
import { meshHearing, routeStop, travelled } from '../testing/meshFixtures'
import { nodePosition, routePlaces } from './meshPositions'
import {
  MESH_NODE_SYMBOLS,
  MESH_PACKET_SYMBOLS,
  MESH_PACKET_TYPE_LABELS,
  meshPacketKind,
  meshPacketTypesOf,
  type MeshPacketKind,
} from './meshSymbols'

/**
 * What the mesh is drawn as. What matters: nothing is told by colour alone, so
 * the shapes must differ, and what is drawn can be made out on each basemap.
 */

const pathsOf = (symbols: Record<string, { path: string }>) =>
  Object.values(symbols).map(({ path }) => path)

/** WCAG 2.2's contrast ratio between two `#rrggbb` colours. */
function contrastRatio(first: string, second: string): number {
  const luminanceOf = (colour: string) => {
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const channel = parseInt(colour.slice(start, start + 2), 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [darker, lighter] = [luminanceOf(first), luminanceOf(second)].sort(
    (left, right) => left - right,
  ) as [number, number]
  return (lighter + 0.05) / (darker + 0.05)
}

describe('mesh symbols', () => {
  it('gives every node role, and every kind of packet, a shape of its own', () => {
    expect(new Set(pathsOf(MESH_NODE_SYMBOLS)).size).toBe(5)
    expect(new Set(pathsOf(MESH_PACKET_SYMBOLS)).size).toBe(7)
  })

  it.each<[MeshPacketType, MeshPacketKind]>([
    ['advert', 'advert'],
    ['grp_txt', 'channel'],
    ['grp_data', 'channel'],
    ['txt_msg', 'direct'],
    ['req', 'request'],
    ['response', 'request'],
    ['anon_req', 'request'],
    ['ack', 'delivery'],
    ['path', 'delivery'],
    ['trace', 'trace'],
    ['multipart', 'other'],
    ['raw_custom', 'other'],
  ])('draws a %s packet as %s', (type, kind) => {
    expect(meshPacketKind(type)).toBe(kind)
  })

  it('finds every type of the kinds asked for, and none for no kind', () => {
    expect(meshPacketTypesOf(['request', 'trace'])).toEqual([
      'req',
      'response',
      'anon_req',
      'trace',
    ])
    expect(meshPacketTypesOf([])).toEqual([])
    const everyKind = Object.keys(MESH_PACKET_SYMBOLS) as MeshPacketKind[]
    expect(meshPacketTypesOf(everyKind)).toHaveLength(16)
  })

  it('names each packet type differently', () => {
    expect(new Set(Object.values(MESH_PACKET_TYPE_LABELS)).size).toBe(16)
  })
})

describe('mesh palettes', () => {
  it.each(Object.keys(MESH_PALETTES) as MeshGround[])(
    'can be made out on the %s basemap (WCAG 1.4.11)',
    (ground) => {
      const palette = MESH_PALETTES[ground]
      for (const colour of [palette.node, palette.link, ...Object.values(palette.packets)]) {
        expect(contrastRatio(colour, palette.ground)).toBeGreaterThanOrEqual(3)
      }
    },
  )

  it('uses one ink for every packet at night', () => {
    expect(new Set(Object.values(MESH_PALETTES.night.packets)).size).toBe(1)
  })
})

describe('mesh layer ids', () => {
  it('lists every layer once, links at the bottom and packets on top', () => {
    expect(new Set(MESH_LAYER_IDS).size).toBe(Object.keys(MESH_LAYER).length)
    expect(MESH_LAYER_IDS[0]).toBe(MESH_LAYER.links)
    expect(MESH_LAYER_IDS.at(-1)).toBe(MESH_LAYER.packets)
  })
})

describe('nodePosition', () => {
  it('gives longitude first, as the map wants it, zeros included', () => {
    expect(nodePosition({ latitude: 51, longitude: -1 })).toEqual([-1, 51])
    expect(nodePosition({ latitude: 0, longitude: 0 })).toEqual([0, 0])
  })

  it.each([
    ['no node', undefined],
    ['no latitude', { latitude: null, longitude: 1 }],
    ['no longitude', { latitude: 1, longitude: null }],
  ])('is null with %s', (_label, place) => {
    expect(nodePosition(place)).toBeNull()
  })
})

describe('routePlaces', () => {
  it('gathers the known places of every hearing', () => {
    const hearings = [
      meshHearing({ route: travelled(routeStop('a', [1, 2]), routeStop('b', null)) }),
      meshHearing({ route: travelled(routeStop('c', [3, 4])) }),
    ]
    expect(routePlaces(hearings)).toEqual([
      [1, 2],
      [3, 4],
    ])
  })
})
