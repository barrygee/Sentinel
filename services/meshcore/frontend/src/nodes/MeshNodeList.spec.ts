import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { dateAndTime } from '../log/packetText'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import { HEARD_AT, meshNode } from '../testing/meshFixtures'
import MeshNodeList from './MeshNodeList.vue'

/**
 * The map's nodes as a list. What matters: every node is here, placed or not,
 * in an order that holds still, and each leads to its packets and its place.
 */

const NODES = [
  meshNode('bb', { name: 'Hilltop', latitude: 54.1, longitude: -2 }),
  meshNode('aa', {
    name: 'Alice',
    role: 'companion',
    latitude: null,
    longitude: null,
    firstHeardAt: HEARD_AT - 5_000,
    lastActiveAt: HEARD_AT - 120_000,
  }),
]

function mountList(nodes = NODES) {
  const mesh = useMeshStore()
  mesh.setNodes(nodes)
  mesh.now = HEARD_AT
  const list = mount(MeshNodeList, { props: { searchText: '' } })
  const headers = () => list.findAll('.mesh-disclosure-row-header')
  const button = (name: string) => list.findAll('button').find((found) => found.text() === name)
  return {
    list,
    headers,
    button,
    mesh,
    names: () => list.findAll('.mesh-node-row-name').map((name) => name.text()),
  }
}

describe('MeshNodeList', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('lists every node by name, with its role and when it was last active', () => {
    const { headers, names } = mountList()
    expect(names()).toEqual(['Alice', 'Hilltop'])
    expect(headers()[0]!.text()).toContain('Companion · active 2 min ago')
    expect(headers()[1]!.text()).toContain('Repeater · active just now')
  })

  it('finds nodes, and says when there are none', async () => {
    const { list, names } = mountList()
    const status = () => list.get('[role="status"]').text()
    expect(status()).toBe('')
    await list.setProps({ searchText: 'hill' })
    expect(names()).toEqual(['Hilltop'])
    await list.setProps({ searchText: 'nobody' })
    expect(names()).toEqual([])
    expect(status()).toBe('No node matches.')
    useMeshStore().setNodes([])
    await list.vm.$nextTick()
    expect(status()).toBe('No nodes heard yet.')
  })

  it('opens one node at a time, with what is known of it', async () => {
    const { list, headers } = mountList()
    const facts = () => list.findAll('dd').map((fact) => fact.text())
    await headers()[0]!.trigger('click')
    expect(facts()).toEqual([
      'Not given',
      dateAndTime(HEARD_AT),
      dateAndTime(HEARD_AT - 5_000),
      'aa',
    ])
    await headers()[1]!.trigger('click')
    expect(facts()[0]).toBe('54.10000, -2.00000')
    expect(facts()).toHaveLength(4)
    await headers()[1]!.trigger('click')
    expect(facts()).toEqual([])
  })

  it.each([
    ['Sent', { sender: 'aa', via: null, receiver: null }],
    ['Passed on', { sender: null, via: 'aa', receiver: null }],
    ['Received', { sender: null, via: null, receiver: 'aa' }],
  ])('shows only the packets a node %s', async (name, expected) => {
    const log = useMeshLogStore()
    log.toggleKind('trace')
    log.filterByNode('sender', 'bb')
    const { list, headers, button } = mountList()
    await headers()[0]!.trigger('click')
    await button(name)!.trigger('click')
    expect(log.nodeFilters).toEqual(expected)
    expect(log.kinds).toEqual([])
    expect(list.emitted('packetsWanted')).toHaveLength(1)
  })

  it('shows a node on the map when its place is known', async () => {
    const { headers, button, mesh } = mountList()
    const onRequest = vi.fn()
    mesh.onMapRequest(onRequest)
    await headers()[0]!.trigger('click')
    expect(button('Show on map')).toBeUndefined()
    await headers()[1]!.trigger('click')
    await button('Show on map')!.trigger('click')
    expect(onRequest).toHaveBeenCalledExactlyOnceWith({ kind: 'locate', position: [-2, 54.1] })
  })

  it('lists a hundred nodes, and more on request', async () => {
    const { names, button } = mountList(
      Array.from({ length: 101 }, (_unused, index) => meshNode(`k${index}`)),
    )
    expect(names()).toHaveLength(100)
    await button('Show more')!.trigger('click')
    expect(names()).toHaveLength(101)
    expect(button('Show more')).toBeUndefined()
  })
})
