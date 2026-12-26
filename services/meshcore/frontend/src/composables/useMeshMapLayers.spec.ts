import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick, ref } from 'vue'
import { DEFAULT_MESH_LABEL_FIELDS } from '../map/meshLabel'
import type { MapEdges } from '../map/mapFraming'
import { MESH_LAYER, MESH_LAYER_IDS } from '../map/meshLayerIds'
import { MESH_PALETTES, type MeshGround } from '../map/meshPalette'
import { useMeshLogStore } from '../stores/meshLogStore'
import { MESH_ACTIVE_WINDOW_MS, useMeshStore } from '../stores/meshStore'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import {
  ahead,
  HEARD_AT,
  meshLink,
  meshNode,
  meshHearing,
  meshPacket,
  meshPacketDetail,
  routeStop,
  travelled,
} from '../testing/meshFixtures'
import { useMeshMapLayers } from './useMeshMapLayers'

/**
 * The mesh store drawn on a host's map. What matters: the map follows the
 * store, the operator's switches and the theme, and lets go when told to.
 */

const NODES = [
  meshNode('a', { longitude: 0 }),
  meshNode('b', { longitude: 1, lastActiveAt: HEARD_AT - MESH_ACTIVE_WINDOW_MS - 1 }),
]

function runLayers(coveredEdges?: () => MapEdges) {
  const map = new FakeMeshMap()
  const store = useMeshStore()
  const visible = ref(true)
  const ground = ref<MeshGround>('dark')
  const scope = effectScope()
  const layers = scope.run(() =>
    useMeshMapLayers({ visible, ground, ...(coveredEdges && { coveredEdges }) }),
  )!
  return { map, store, visible, ground, scope, ...layers }
}

describe('useMeshMapLayers', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: HEARD_AT })
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    // jsdom has no canvas; the images have a spec of their own.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('draws what the store already knows, links under nodes under packets', () => {
    const { map, store, onStyleLoaded } = runLayers()
    store.setNodes(NODES)
    store.setLinks([meshLink('a', 'b', 1)])
    onStyleLoaded(map.asMap)
    const { bareNodeNames, hoveredBareNodeName } = MESH_LAYER
    expect([...map.layers.keys()]).toEqual(
      MESH_LAYER_IDS.filter((id) => id !== bareNodeNames && id !== hoveredBareNodeName),
    )
    expect(map.featuresOf(MESH_LAYER.links)).toHaveLength(1)
    expect(map.featuresOf(MESH_LAYER.nodes).map(({ properties }) => properties!.opacity)).toEqual([
      1, 0.45,
    ])
  })

  it('follows the store, drawing links once their nodes arrive', async () => {
    const { map, store, onStyleLoaded } = runLayers()
    onStyleLoaded(map.asMap)
    store.setLinks([meshLink('a', 'b', 1)])
    await nextTick()
    expect(map.featuresOf(MESH_LAYER.links)).toHaveLength(0)
    store.setNodes(NODES)
    await nextTick()
    expect(map.featuresOf(MESH_LAYER.nodes)).toHaveLength(2)
    expect(map.featuresOf(MESH_LAYER.links)).toHaveLength(1)
  })

  it('shows and hides the mesh, and its links by themselves', async () => {
    const { map, store, visible, onStyleLoaded } = runLayers()
    onStyleLoaded(map.asMap)
    store.linksShown = false
    await nextTick()
    expect(map.visibility.get(MESH_LAYER.links)).toBe('none')
    expect(map.visibility.get(MESH_LAYER.nodes)).toBe('visible')

    visible.value = false
    store.linksShown = true
    await nextTick()
    expect(new Set(map.visibility.values())).toEqual(new Set(['none']))
  })

  it('redraws in order, nodes and all, when the label fields change', async () => {
    const map = new FakeMeshMap()
    const labelFields = ref(DEFAULT_MESH_LABEL_FIELDS)
    const { onStyleLoaded } = effectScope().run(() =>
      useMeshMapLayers({ visible: ref(false), ground: ref<MeshGround>('dark'), labelFields }),
    )!
    // Before there is a map there is nothing to redraw.
    labelFields.value = { ...DEFAULT_MESH_LABEL_FIELDS, role: true }
    await nextTick()
    expect(map.layers.size).toBe(0)

    useMeshStore().setNodes(NODES)
    onStyleLoaded(map.asMap)
    labelFields.value = { ...DEFAULT_MESH_LABEL_FIELDS, symbol: false }
    await nextTick()
    const { nodeNames, hoveredNodeName } = MESH_LAYER
    expect([...map.layers.keys()]).toEqual(
      MESH_LAYER_IDS.filter((id) => id !== nodeNames && id !== hoveredNodeName),
    )
    expect(map.featuresOf(MESH_LAYER.nodes)).toHaveLength(2)
    expect(new Set(map.visibility.values())).toEqual(new Set(['none']))
  })

  it('keeps how long ago a node was heard up to date, by the minute', async () => {
    const { map, store, onStyleLoaded } = runLayers()
    store.setNodes(NODES)
    onStyleLoaded(map.asMap)
    // So the redraw below is the clock's doing, not the nodes'.
    await nextTick()
    const heard = () => map.featuresOf(MESH_LAYER.nodes)[0]!.properties!.heard
    expect(heard()).toBe('JUST NOW')
    vi.setSystemTime(HEARD_AT + 180_000)
    store.tick()
    await nextTick()
    expect(heard()).toBe('3 MIN AGO')
  })

  it('draws again in the new ground’s colours after a new style', () => {
    const { map, store, ground, onStyleLoaded } = runLayers()
    store.setNodes(NODES)
    onStyleLoaded(map.asMap)
    map.loadNewStyle()
    ground.value = 'bright'
    onStyleLoaded(map.asMap)
    expect(map.featuresOf(MESH_LAYER.nodes)).toHaveLength(2)
    expect(map.layers.get(MESH_LAYER.links)!.paint).toMatchObject({
      'line-color': MESH_PALETTES.bright.link,
    })
  })

  it('plays live packets, with uncertain hops while they are wanted', () => {
    const { map, store, onStyleLoaded } = runLayers()
    onStyleLoaded(map.asMap)
    vi.advanceTimersByTime(1_000)
    const stops = [routeStop('a', [0, 0]), routeStop('b', [1, 0])]
    store.uncertainHopsShown = false
    store.receivePacket(meshPacket('aa', { route: ahead(...stops) }))
    store.receivePacket(meshPacket('bb', { route: travelled(...stops) }))
    vi.advanceTimersByTime(100)
    expect(map.featuresOf(MESH_LAYER.packets)).toHaveLength(1)

    store.uncertainHopsShown = true
    store.receivePacket(meshPacket('cc', { route: ahead(...stops) }))
    vi.advanceTimersByTime(100)
    expect(map.featuresOf(MESH_LAYER.packets)).toHaveLength(2)
  })

  it('draws only the live packets the log wants, and none while it is paused', () => {
    const { map, store, onStyleLoaded } = runLayers()
    const log = useMeshLogStore()
    onStyleLoaded(map.asMap)
    vi.advanceTimersByTime(1_000)
    const route = travelled(routeStop('a', [0, 0]), routeStop('b', [1, 0]))
    log.toggleKind('trace')
    store.receivePacket(meshPacket('aa', { route, type: 'advert' }))
    expect(vi.getTimerCount()).toBe(0)
    log.pause()
    store.receivePacket(meshPacket('bb', { route, type: 'trace' }))
    expect(vi.getTimerCount()).toBe(0)
    log.resume()
    store.receivePacket(meshPacket('cc', { route, type: 'trace' }))
    vi.advanceTimersByTime(100)
    expect(map.featuresOf(MESH_LAYER.packets)).toHaveLength(1)
  })

  describe('what is asked of the map', () => {
    const route = travelled(routeStop('a', [10, 10]), routeStop('b', [350, 10]))
    const packet = meshPacketDetail('aa', { hearings: [meshHearing({ route })] })
    const covered = { top: 1, right: 2, bottom: 3, left: 104 }

    it('replays a route once it is framed clear of what covers the map', () => {
      const { map, store, onStyleLoaded } = runLayers(() => covered)
      onStyleLoaded(map.asMap)
      vi.advanceTimersByTime(1_000)
      store.requestOnMap({ kind: 'replay', packet })
      expect(map.fitBounds).toHaveBeenCalledExactlyOnceWith(
        [
          [10, 10],
          [350, 10],
        ],
        expect.objectContaining({ padding: { top: 49, right: 50, bottom: 51, left: 152 } }),
      )
      expect(vi.getTimerCount()).toBe(0)
      map.endMove()
      vi.advanceTimersByTime(100)
      expect(map.featuresOf(MESH_LAYER.packets)).toHaveLength(1)
    })

    it('drops a replay whose map went while it moved', () => {
      const { map, store, onStyleLoaded, detach } = runLayers()
      onStyleLoaded(map.asMap)
      store.requestOnMap({ kind: 'replay', packet })
      detach()
      map.endMove()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('stays put for a packet with no place known', () => {
      const { map, store, onStyleLoaded } = runLayers()
      onStyleLoaded(map.asMap)
      store.requestOnMap({ kind: 'replay', packet: meshPacketDetail('aa') })
      expect(map.fitBounds).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('centres on a place, by default with only a margin around it', () => {
      const { map, store, scope, onStyleLoaded } = runLayers()
      store.requestOnMap({ kind: 'locate', position: [1, 2] })
      expect(map.easeTo).not.toHaveBeenCalled()
      onStyleLoaded(map.asMap)
      store.requestOnMap({ kind: 'locate', position: [1, 2] })
      expect(map.easeTo).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ center: [1, 2], offset: [0, 0] }),
      )
      scope.stop()
      map.loadNewStyle()
      onStyleLoaded(map.asMap)
      store.requestOnMap({ kind: 'locate', position: [1, 2] })
      expect(map.easeTo).toHaveBeenCalledOnce()
    })
  })

  it('ignores the store and the switches before there is a map', async () => {
    const { store, visible } = runLayers()
    store.setNodes(NODES)
    store.receivePacket(meshPacket('aa', { route: travelled(routeStop('a', [0, 0])) }))
    visible.value = false
    await nextTick()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['detach', 'its owner going away'])('lets go of the map on %s', async (way) => {
    const { map, store, scope, onStyleLoaded, detach } = runLayers()
    onStyleLoaded(map.asMap)
    const route = travelled(routeStop('a', [0, 0]), routeStop('b', [1, 0]))
    store.receivePacket(meshPacket('aa', { route }))
    if (way === 'detach') detach()
    else scope.stop()
    expect(vi.getTimerCount()).toBe(0)

    store.setNodes(NODES)
    store.receivePacket(meshPacket('bb', { route }))
    await nextTick()
    expect(map.featuresOf(MESH_LAYER.nodes)).toEqual([])
    map.fire('mousemove', MESH_LAYER.nodes, { features: [{ properties: { publicKey: 'a' } }] })
    expect(map.setFilter).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('hears no more packets once its owner has gone, even on a map loaded since', () => {
    const { map, store, scope, onStyleLoaded } = runLayers()
    scope.stop()
    onStyleLoaded(map.asMap)
    const route = travelled(routeStop('a', [0, 0]), routeStop('b', [1, 0]))
    store.receivePacket(meshPacket('aa', { route }))
    expect(vi.getTimerCount()).toBe(0)
  })
})
