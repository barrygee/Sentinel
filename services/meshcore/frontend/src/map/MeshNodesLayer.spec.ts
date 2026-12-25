import { describe, expect, it } from 'vitest'
import type { MeshNode } from '../api/meshTypes'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import { HEARD_AT, meshNode } from '../testing/meshFixtures'
import { MESH_LAYER } from './meshLayerIds'
import { MeshNodesLayer } from './MeshNodesLayer'
import { MESH_PALETTES } from './meshPalette'

/**
 * The nodes on the map. What matters: each shows by role at its place, fades
 * when quiet, carries a name the map can write, and is named under the pointer.
 */

function drawnLayer() {
  const map = new FakeMeshMap()
  const layer = new MeshNodesLayer(map.asMap, 'Some Font')
  layer.draw(MESH_PALETTES.dark)
  return { map, layer }
}

function propertiesOf(node: MeshNode): GeoJSON.GeoJsonProperties {
  const { map, layer } = drawnLayer()
  layer.setNodes([node], HEARD_AT)
  return map.featuresOf(MESH_LAYER.nodes)[0]!.properties
}

const pointAt = (map: FakeMeshMap, publicKey: string) =>
  map.fire('mousemove', MESH_LAYER.nodes, { features: [{ properties: { publicKey } }] })

describe('MeshNodesLayer', () => {
  it('draws each node with a position, and its name, at its place', () => {
    const { map, layer } = drawnLayer()
    layer.setNodes([meshNode('a'), meshNode('b', { latitude: null })], HEARD_AT)
    const expected = [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-1, 51] },
        properties: {
          publicKey: 'a',
          name: 'Node a',
          image: 'mesh-node-repeater',
          opacity: 1,
          order: 1,
        },
      },
    ]
    expect(map.featuresOf(MESH_LAYER.nodes)).toEqual(expected)
    expect(map.featuresOf(MESH_LAYER.nodeNames)).toEqual(expected)
  })

  it('fades a node not active since the time given', () => {
    expect(propertiesOf(meshNode('a', { lastActiveAt: HEARD_AT - 1 }))!.opacity).toBe(0.45)
  })

  it('keeps repeaters above the rest', () => {
    expect(propertiesOf(meshNode('a', { role: 'companion' }))).toMatchObject({
      image: 'mesh-node-companion',
      order: 0,
    })
  })

  it.each([
    ['without its emoji', '🏔️ Hill  👩‍🚀 Top 🇬🇧', 'Hill Top'],
    ['as its key when it has only emoji', '📡', '01234567'],
    ['as its key when it gives none', null, '01234567'],
    ['with its digits, which emoji share', 'Node 7 #1', 'Node 7 #1'],
  ])('names a node %s', (_label, name, written) => {
    expect(propertiesOf(meshNode('0123456789abcdef', { name }))!.name).toBe(written)
  })

  it('writes names in the host’s font', () => {
    const { map } = drawnLayer()
    expect(map.layers.get(MESH_LAYER.nodeNames)!.layout).toMatchObject({
      'text-font': ['Some Font'],
    })
  })

  it('names the node under the pointer, once, until it leaves', () => {
    const { map } = drawnLayer()
    pointAt(map, 'a')
    pointAt(map, 'a')
    expect(map.setFilter.mock.calls).toEqual([
      [MESH_LAYER.hoveredNodeName, ['==', ['get', 'publicKey'], 'a']],
    ])
    map.fire('mouseleave', MESH_LAYER.nodes)
    expect(map.filters.get(MESH_LAYER.hoveredNodeName)).toEqual(['==', ['get', 'publicKey'], ''])
  })

  it('names none when the pointer is over no node', () => {
    const { map } = drawnLayer()
    map.fire('mousemove', MESH_LAYER.nodes)
    map.fire('mousemove', MESH_LAYER.nodes, { features: [] })
    expect(map.setFilter).not.toHaveBeenCalled()
  })

  it('still names the node under the pointer after a new style', () => {
    const { map, layer } = drawnLayer()
    map.loadNewStyle()
    pointAt(map, 'a')
    expect(map.setFilter).not.toHaveBeenCalled()
    layer.draw(MESH_PALETTES.bright)
    expect(map.layers.get(MESH_LAYER.hoveredNodeName)).toMatchObject({
      filter: ['==', ['get', 'publicKey'], 'a'],
    })
  })

  it('stops following the pointer once detached', () => {
    const { map, layer } = drawnLayer()
    pointAt(map, 'a')
    layer.detach()
    pointAt(map, 'b')
    map.fire('mouseleave', MESH_LAYER.nodes)
    expect(map.setFilter).toHaveBeenCalledOnce()
  })
})
