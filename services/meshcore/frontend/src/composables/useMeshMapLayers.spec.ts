import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick, ref } from 'vue'
import { MESH_LAYER, MESH_LAYER_IDS } from '../map/meshLayerIds'
import { MESH_PALETTES, type MeshGround } from '../map/meshPalette'
import { MESH_ACTIVE_WINDOW_MS, useMeshStore } from '../stores/meshStore'
import { FakeMeshMap } from '../testing/fakeMeshMap'
import {
  ahead,
  HEARD_AT,
  meshLink,
  meshNode,
  meshPacket,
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

function runLayers() {
  const map = new FakeMeshMap()
  const store = useMeshStore()
  const visible = ref(true)
  const ground = ref<MeshGround>('dark')
  const scope = effectScope()
  const layers = scope.run(() => useMeshMapLayers({ visible, ground }))!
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
    expect([...map.layers.keys()]).toEqual(MESH_LAYER_IDS)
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
