import { describe, expect, it } from 'vitest'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import { meshLink, meshNode } from '../testing/meshFixtures'
import { MESH_LAYER } from './meshLayerIds'
import { MeshLinksLayer } from './MeshLinksLayer'
import { MESH_PALETTES } from './meshPalette'

/** The links between nodes, and what every mesh layer does with its map. */

const NODES = new Map(
  [
    meshNode('a', { longitude: 0, latitude: 1 }),
    meshNode('b', { longitude: 2, latitude: 3 }),
    meshNode('nowhere', { longitude: null }),
  ].map((node) => [node.publicKey, node]),
)

function drawnLayer() {
  const map = new FakeMeshMap()
  const layer = new MeshLinksLayer(map.asMap)
  layer.draw(MESH_PALETTES.dark)
  return { map, layer }
}

describe('MeshLinksLayer', () => {
  it('draws one line for both directions, with their packets added up', () => {
    const { map, layer } = drawnLayer()
    layer.setLinks([meshLink('b', 'a', 5), meshLink('a', 'b', 7)], NODES)
    expect(map.featuresOf(MESH_LAYER.links)).toEqual([
      {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [2, 3],
            [0, 1],
          ],
        },
        properties: { packets: 12 },
      },
    ])
  })

  it.each([
    ['from a node with no position', meshLink('nowhere', 'a', 1)],
    ['to a node with no position', meshLink('a', 'nowhere', 1)],
    ['to a node not listed', meshLink('a', 'stranger', 1)],
  ])('leaves out a link %s', (_label, link) => {
    const { map, layer } = drawnLayer()
    layer.setLinks([link], NODES)
    expect(map.featuresOf(MESH_LAYER.links)).toEqual([])
  })

  it('takes links before it is drawn without failing', () => {
    const map = new FakeMeshMap()
    new MeshLinksLayer(map.asMap).setLinks([meshLink('a', 'b', 1)], NODES)
    expect(map.sources.size).toBe(0)
  })

  it('draws in the palette’s colour, and in a new one when drawn again', () => {
    const { map, layer } = drawnLayer()
    layer.draw(MESH_PALETTES.bright)
    expect(map.layers.size).toBe(1)
    expect(map.layers.get(MESH_LAYER.links)!.paint).toMatchObject({
      'line-color': MESH_PALETTES.bright.link,
    })
  })

  it('stays hidden through a new style, which drops its layers', () => {
    const { map, layer } = drawnLayer()
    expect(map.visibility.get(MESH_LAYER.links)).toBe('visible')
    layer.setVisible(false)
    expect(map.visibility.get(MESH_LAYER.links)).toBe('none')

    map.loadNewStyle()
    // Between the style's going and the redraw there is no layer to show.
    layer.setVisible(false)
    layer.draw(MESH_PALETTES.dark)
    expect(map.visibility.get(MESH_LAYER.links)).toBe('none')
    layer.setVisible(true)
    expect(map.visibility.get(MESH_LAYER.links)).toBe('visible')
  })
})
