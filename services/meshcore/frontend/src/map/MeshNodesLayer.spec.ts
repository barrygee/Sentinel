import { describe, expect, it } from 'vitest'
import type { MeshNode } from '../api/meshTypes'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import { HEARD_AT, meshNode } from '../testing/meshFixtures'
import { MESH_LAYER } from './meshLayerIds'
import { MeshNodesLayer } from './MeshNodesLayer'
import { MESH_PALETTES } from './meshPalette'
import { DEFAULT_MESH_LABEL_FIELDS, type MeshLabelFields } from './meshLabel'
import { BARE_LABEL_IMAGE_ID, LABEL_IMAGE_ID } from './meshSymbolImages'

/**
 * The nodes on the map. What matters: each shows by role at its place, fades
 * when quiet, carries a name the map can write, and is named under the pointer.
 */

function drawnLayer(labelFields: Partial<MeshLabelFields> = {}) {
  const map = new FakeMeshMap()
  const layer = new MeshNodesLayer(map.asMap, { latin: 'Latin Font', other: 'Any Font' })
  layer.setLabelFields({ ...DEFAULT_MESH_LABEL_FIELDS, ...labelFields })
  layer.draw(MESH_PALETTES.dark)
  return { map, layer }
}

function propertiesOf(node: MeshNode): GeoJSON.GeoJsonProperties {
  const { map, layer } = drawnLayer()
  layer.setNodes([node], HEARD_AT, HEARD_AT + 7_200_000)
  return map.featuresOf(MESH_LAYER.nodes)[0]!.properties
}

const pointAt = (map: FakeMeshMap, publicKey: string) =>
  map.fire('mousemove', MESH_LAYER.nodes, { features: [{ properties: { publicKey } }] })

describe('MeshNodesLayer', () => {
  it('draws each node with a position, and its name, at its place', () => {
    const { map, layer } = drawnLayer()
    layer.setNodes([meshNode('a'), meshNode('b', { latitude: null })], HEARD_AT, HEARD_AT)
    const expected = [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-1, 51] },
        properties: {
          publicKey: 'a',
          name: 'NODE A',
          role: 'REPEATER',
          heard: 'JUST NOW',
          key: 'A',
          position: '51.0000, -1.0000',
          isLatin: true,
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
    ['without its emoji', '🏔️ Hill  👩‍🚀 Top 🇬🇧', 'HILL TOP'],
    ['as its key when it has only emoji', '📡', '01234567'],
    ['as its key when it gives none', null, '01234567'],
    ['with its digits, which emoji share', 'Node 7 #1', 'NODE 7 #1'],
  ])('names a node %s', (_label, name, written) => {
    expect(propertiesOf(meshNode('0123456789abcdef', { name }))!.name).toBe(written)
  })

  it('writes names in the Latin font, or the other for letters it lacks', () => {
    expect(propertiesOf(meshNode('a', { name: 'Café' }))!.isLatin).toBe(true)
    // Its capital is past the Latin font's last letter, though it isn't.
    expect(propertiesOf(meshNode('a', { name: 'ÿ' }))!.isLatin).toBe(false)
    expect(propertiesOf(meshNode('a', { name: 'Київ' }))!.isLatin).toBe(false)
    const { map } = drawnLayer()
    expect(map.layers.get(MESH_LAYER.nodeNames)!.layout).toMatchObject({
      'text-font': [
        'case',
        ['get', 'isLatin'],
        ['literal', ['Latin Font']],
        ['literal', ['Any Font']],
      ],
    })
  })

  it('puts each name on a label with its well under the node, faded with it', () => {
    const { map } = drawnLayer()
    const label = map.layers.get(MESH_LAYER.nodeNames)!
    // The well is 26 px, so its middle is 13 px and 6 px before the name, laid out at 28 px.
    expect(label.layout).toMatchObject({
      'icon-image': LABEL_IMAGE_ID,
      'icon-text-fit': 'both',
      'text-anchor': 'left',
      'text-size': 28,
      'text-offset': [19 / 28, -0.5 / 28],
    })
    expect(label.paint).toMatchObject({
      'text-opacity': ['get', 'opacity'],
      'icon-opacity': ['get', 'opacity'],
    })
  })

  it('describes a node for its label: role, when last active, key and place', () => {
    const publicKey = '0123456789abcdef'
    const node = meshNode(publicKey, { role: 'room', latitude: 51.123456, longitude: -0.1 })
    expect(propertiesOf(node)).toMatchObject({
      role: 'ROOM SERVER',
      heard: '2 H AGO',
      key: '01234567',
      position: '51.1235, -0.1000',
    })
  })

  describe('what the labels show', () => {
    /** The label's text at its drawn sizes: each part, and its size in pixels. */
    function labelText(map: FakeMeshMap): [unknown, number][] {
      const layout = map.layers.get(MESH_LAYER.nodeNames)!.layout as Record<string, unknown>
      const [, ...parts] = layout['text-field'] as unknown[]
      const written: [unknown, number][] = []
      for (let index = 0; index < parts.length; index += 2) {
        const { 'font-scale': scale } = parts[index + 1] as { 'font-scale': number }
        written.push([parts[index], Math.round((layout['text-size'] as number) * scale)])
      }
      return written
    }

    it('is the name alone to begin with', () => {
      expect(labelText(drawnLayer().map)).toEqual([[['get', 'name'], 14]])
    })

    it('adds each field wanted after the name, small, behind its caption', () => {
      const { map } = drawnLayer({ role: true, heard: true, key: true, position: true })
      expect(labelText(map)).toEqual([
        [['get', 'name'], 14],
        ['   ROLE ', 10],
        [['get', 'role'], 12],
        ['   HEARD ', 10],
        [['get', 'heard'], 12],
        ['   KEY ', 10],
        [['get', 'key'], 12],
        ['   POS ', 10],
        [['get', 'position'], 12],
      ])
    })

    it('starts with the first field when the name is off', () => {
      const { map } = drawnLayer({ name: false, key: true })
      expect(labelText(map)).toEqual([
        ['KEY ', 10],
        [['get', 'key'], 12],
      ])
    })

    it('is nothing but the symbols on the map with every other field off', () => {
      const { map } = drawnLayer({ name: false })
      expect([...map.layers.keys()]).toEqual([MESH_LAYER.nodes])
      pointAt(map, 'a')
      expect(map.setFilter).not.toHaveBeenCalled()
    })

    it('covers the symbols with solid labels without a well when the symbol is off', () => {
      const { map } = drawnLayer({ symbol: false })
      expect([...map.layers.keys()]).toEqual([
        MESH_LAYER.nodes,
        MESH_LAYER.bareNodeNames,
        MESH_LAYER.hoveredBareNodeName,
      ])
      const label = map.layers.get(MESH_LAYER.bareNodeNames)!
      // 12 px in, where a well's middle would be 13 px.
      expect(label.layout).toMatchObject({
        'icon-image': BARE_LABEL_IMAGE_ID,
        'text-offset': [-1 / 28, -0.5 / 28],
      })
      expect(label.paint).toMatchObject({ 'icon-opacity': 1, 'text-opacity': ['get', 'opacity'] })
      pointAt(map, 'a')
      expect(map.setFilter).toHaveBeenCalledExactlyOnceWith(MESH_LAYER.hoveredBareNodeName, [
        '==',
        ['get', 'publicKey'],
        'a',
      ])
    })

    it('leaves nothing of the old labels behind when it changes', () => {
      const { map, layer } = drawnLayer()
      layer.setLabelFields({ ...DEFAULT_MESH_LABEL_FIELDS, symbol: false })
      layer.draw(MESH_PALETTES.dark)
      expect(map.layers.has(MESH_LAYER.nodeNames)).toBe(false)
      expect(map.layers.has(MESH_LAYER.hoveredNodeName)).toBe(false)
      layer.setLabelFields(DEFAULT_MESH_LABEL_FIELDS)
      layer.draw(MESH_PALETTES.dark)
      expect([...map.layers.keys()]).toEqual([
        MESH_LAYER.nodeNames,
        MESH_LAYER.hoveredNodeName,
        MESH_LAYER.nodes,
      ])
    })
  })

  it('draws the symbols over the labels, so none is hidden', () => {
    const { map } = drawnLayer()
    expect([...map.layers.keys()].at(-1)).toBe(MESH_LAYER.nodes)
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
