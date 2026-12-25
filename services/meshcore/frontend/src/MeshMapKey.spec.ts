import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import type { MeshStatus } from './api/meshTypes'
import { MESH_PALETTES, type MeshGround } from './map/meshPalette'
import { MESH_NODE_SYMBOLS, MESH_PACKET_SYMBOLS } from './map/meshSymbols'
import MeshMapKey from './MeshMapKey.vue'
import { useMeshLogStore } from './stores/meshLogStore'
import { useMeshStore } from './stores/meshStore'
import { meshNode, meshPacket, meshSource } from './testing/meshFixtures'

/**
 * The box over the map: status strip, legend and layer switches. What matters:
 * the figures and the feed's state read right, the legend opens from the
 * keyboard and shows what the map shows, and the switches set the store.
 */

function mountKey(status: MeshStatus | null = null, ground: MeshGround = 'dark') {
  return mount(MeshMapKey, { props: { status, ground }, attachTo: document.body })
}

type Key = ReturnType<typeof mountKey>

/** The status strip's figures by label. */
function figuresOf(key: Key): Record<string, string> {
  const texts = (selector: string) => key.findAll(selector).map((element) => element.text())
  const values = texts('dd')
  return Object.fromEntries(texts('dt').map((label, index) => [label, values[index]!]))
}

const listening = (...packets: number[]): MeshStatus => ({
  configured: true,
  configError: null,
  bluetoothPinEntry: 'sentinel',
  sources: packets.map((count) => meshSource({ packets: count })),
})

describe('MeshMapKey', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
  })

  describe('status strip', () => {
    it('shows a dash for what isn’t known yet', () => {
      expect(figuresOf(mountKey())).toEqual({
        Heard: '–',
        'Per min': '–',
        Nodes: '0',
        'Active 24h': '0',
      })
    })

    it('adds up what every source heard, and counts the nodes', () => {
      const store = useMeshStore()
      store.setNodes([
        meshNode('a', { lastActiveAt: Date.now() }),
        meshNode('b', { lastActiveAt: 0 }),
      ])
      expect(figuresOf(mountKey(listening(1_000, 234)))).toMatchObject({
        Heard: (1_234).toLocaleString(),
        Nodes: '2',
        'Active 24h': '1',
      })
    })

    it.each([
      ['one decimal for a quiet mesh', 11, (2.2).toLocaleString()],
      ['none for a busy one', 52, '10'],
    ])('gives the rate %s', async (_label, count, shown) => {
      const store = useMeshStore()
      const receivedAt = Date.now()
      vi.spyOn(Date, 'now').mockReturnValue(receivedAt)
      store.setRecentPackets({
        packets: Array.from({ length: count }, (_unused, index) =>
          meshPacket(`p${index}`, { receivedAt }),
        ),
        hasMore: false,
      })
      expect(figuresOf(mountKey())['Per min']).toBe(shown)
    })

    it('announces the feed’s state politely', async () => {
      const store = useMeshStore()
      const key = mountKey()
      const state = key.get('[role="status"]')
      expect(state.text()).toBe('')
      for (const [streamState, label] of [
        ['connecting', 'Connecting'],
        ['live', 'Live'],
        ['reconnecting', 'Reconnecting'],
      ] as const) {
        store.streamState = streamState
        await key.vm.$nextTick()
        expect(state.text()).toBe(label)
      }
    })
  })

  it('says when the log has paused or filtered the map', async () => {
    const log = useMeshLogStore()
    useMeshStore().streamState = 'live'
    const key = mountKey()
    const state = key.get('[role="status"]')
    log.toggleKind('trace')
    await key.vm.$nextTick()
    expect(state.text()).toBe('Live, filtered')
    log.pause()
    await key.vm.$nextTick()
    expect(state.text()).toBe('Paused, filtered')
    log.clearFilters()
    await key.vm.$nextTick()
    expect(state.text()).toBe('Paused')
  })

  describe('legend', () => {
    it('opens and closes from its button', async () => {
      const key = mountKey()
      const button = key.get('button[aria-controls]')
      const panel = key.get(`[id="${button.attributes('aria-controls')}"]`)
      expect(button.text()).toBe('Legend')
      expect(button.attributes('aria-expanded')).toBe('false')
      expect(panel.isVisible()).toBe(false)

      await button.trigger('click')
      expect(button.attributes('aria-expanded')).toBe('true')
      expect(panel.isVisible()).toBe(true)
      await button.trigger('click')
      expect(panel.isVisible()).toBe(false)
    })

    it.each(['dark', 'bright', 'night'] as const)(
      'shows every symbol as the %s map draws it',
      (ground) => {
        const palette = MESH_PALETTES[ground]
        const groups = mountKey(null, ground).findAll('section section')
        const [nodes, packets] = groups.map((group) =>
          group.findAll('li').map((entry) => ({
            label: entry.text(),
            path: entry.get('path').attributes('d'),
            style: (entry.get('svg').element as SVGElement).style,
          })),
        )
        // The browser writes colours as rgb(); a throwaway style says how.
        const written = (colour: string) => {
          const { style } = document.createElement('i')
          style.color = colour
          return style.color
        }
        expect(groups.map((group) => group.get('h3').text())).toEqual(['Nodes', 'Packets'])
        expect(nodes!.map(({ label, path }) => ({ label, path }))).toEqual(
          Object.values(MESH_NODE_SYMBOLS),
        )
        expect(packets!.map(({ label, path }) => ({ label, path }))).toEqual(
          Object.values(MESH_PACKET_SYMBOLS),
        )
        expect(nodes!.every(({ style }) => style.color === written(palette.node))).toBe(true)
        expect(packets!.map(({ style }) => style.color)).toEqual(
          Object.values(palette.packets).map(written),
        )
        expect(packets![0]!.style.backgroundColor).toBe(written(palette.ground))
      },
    )

    it.each([
      ['Links', 'linksShown'],
      ['Uncertain hops', 'uncertainHopsShown'],
    ] as const)('switches %s off and on', async (name, setting) => {
      const store = useMeshStore()
      const control = mountKey().get(`[role="switch"][aria-label="${name}"]`)
      expect(control.attributes('aria-checked')).toBe('true')
      await control.trigger('click')
      expect(store[setting]).toBe(false)
      expect(control.attributes('aria-checked')).toBe('false')
      await control.trigger('click')
      expect(store[setting]).toBe(true)
    })
  })

  it('has no accessibility violations, closed or open', async () => {
    const key = mountKey(listening(1))
    expect(await axe(key.element)).toHaveNoViolations()
    await key.get('button[aria-controls]').trigger('click')
    expect(await axe(key.element)).toHaveNoViolations()
  })
})
