import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import type { MeshApi } from '../api/meshApi'
import type { MeshPacket, MeshPacketDetail } from '../api/meshTypes'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import { deferred } from '../testing/deferred'
import {
  ahead,
  meshHearing,
  meshPacket,
  meshPacketDetail,
  routeStop,
  travelled,
} from '../testing/meshFixtures'
import MeshPacketList from './MeshPacketList.vue'
import { dateAndTime, timeOfDay } from './packetText'

/**
 * The log's rows. What matters: a row reads as the packet's story (what, who,
 * which way, how sure), opening it shows every hearing, and Replay asks the map
 * for just that packet.
 */

const NOW = Date.now()
const ALICE = routeStop('aa', null, { kind: 'sender', name: 'Alice' })
const HILLTOP = routeStop('bb', [1, 2], { name: 'Hilltop' })

/** What a sighted operator reads: without the text meant for screen readers. */
function visibleText(element: Element): string {
  const copy = element.cloneNode(true) as Element
  copy.querySelectorAll('.mesh-hidden-text').forEach((hidden) => hidden.remove())
  return copy.textContent!.replace(/\s+/g, ' ').trim()
}

async function mountList(
  packets: MeshPacket[],
  detail: Partial<MeshPacketDetail> = {},
  hasMore = false,
) {
  useMeshLogStore().finishRead({ packets, hasMore })
  const getPacket = vi.fn<MeshApi['getPacket']>(async (hash) => meshPacketDetail(hash, detail))
  const list = mount(MeshPacketList, {
    props: { api: { getPacket }, packets: useMeshLogStore().shownPackets },
  })
  const headers = () => list.findAll('.mesh-disclosure-row-header')
  const open = async (index = 0) => {
    await headers()[index]!.trigger('click')
    await flushPromises()
  }
  const button = (name: string) => list.findAll('button').find((found) => found.text() === name)
  /** The value beside each label under `root`. */
  const facts = () =>
    Object.fromEntries(
      list.findAll('.mesh-fact').map((fact) => [fact.get('dt').text(), fact.get('dd').text()]),
    )
  return { list, headers, open, button, facts, getPacket }
}
const heard = (hash: string, fields: Parameters<typeof meshPacket>[1] = {}) =>
  meshPacket(hash, { receivedAt: NOW, ...fields })

describe('MeshPacketList', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('a row', () => {
    it('gives the type, time, message, path and counts', async () => {
      const { headers } = await mountList([
        heard('p', {
          type: 'grp_txt',
          channelName: 'Public',
          message: { senderName: 'Alice', text: 'Hello', senderTimestamp: 0 },
          route: travelled(ALICE, HILLTOP),
          observationCount: 3,
        }),
      ])
      expect(visibleText(headers()[0]!.element)).toBe(
        `Channel message · Public${timeOfDay(NOW)}Alice: HelloAlice → Hilltop1 hop · heard by 3`,
      )
    })

    it('leaves out a channel, message or sender’s name it doesn’t have', async () => {
      const { headers } = await mountList([
        heard('a', { message: { senderName: null, text: 'Anonymous', senderTimestamp: 0 } }),
        heard('b', { receivedAt: NOW - 1 }),
      ])
      expect(headers()[0]!.get('.mesh-packet-row-message').text()).toBe('Anonymous')
      expect(headers()[0]!.get('.mesh-packet-row-type').text()).toBe('Advert')
      expect(headers()[1]!.find('.mesh-packet-row-message').exists()).toBe(false)
    })

    it('says a route is still to come, and marks what is uncertain in words too', async () => {
      const { headers } = await mountList([
        heard('p', {
          route: ahead(
            HILLTOP,
            routeStop('cc', null, { name: 'Dale', ambiguous: true }),
            routeStop(null, null, { namedAs: 'ee' }),
          ),
        }),
      ])
      const path = headers()[0]!.get('.mesh-route-path')
      expect(visibleText(path.element)).toBe('Still to come: Hilltop → Dale ⚠ → ee ⚠')
      expect(path.findAll('.mesh-route-stop-name').map((stop) => stop.attributes('title'))).toEqual(
        [undefined, 'More than one node fits', 'No known node fits'],
      )
      expect(path.findAll('.mesh-hidden-text').map((hidden) => hidden.text())).toEqual([
        'to',
        '(uncertain)',
        'to',
        '(uncertain)',
      ])
    })
  })

  describe('opening', () => {
    it('opens one row at a time, and closes it again', async () => {
      const { headers, open, getPacket, list } = await mountList([
        heard('a'),
        heard('b', { receivedAt: NOW - 1 }),
      ])
      const expanded = () => headers().map((header) => header.attributes('aria-expanded'))
      await open(0)
      expect(expanded()).toEqual(['true', 'false'])
      const bodyId = headers()[0]!.attributes('aria-controls')
      expect(list.get(`[id="${bodyId}"]`).text()).toContain('Replay on map')
      await open(1)
      expect(expanded()).toEqual(['false', 'true'])
      await open(1)
      expect(expanded()).toEqual(['false', 'false'])
      expect(getPacket.mock.calls).toEqual([['a'], ['b']])
    })

    it('says it is reading, then that it couldn’t', async () => {
      const answer = deferred<MeshPacketDetail>()
      const { list, headers, getPacket } = await mountList([heard('a')])
      getPacket.mockReturnValueOnce(answer.promise)
      await headers()[0]!.trigger('click')
      expect(list.get('[role="status"]').text()).toBe('Reading the packet…')
      answer.reject(new Error('gone'))
      await flushPromises()
      expect(list.get('[role="status"]').text()).toBe(
        'This packet can’t be read. It may be too old to be kept.',
      )
    })
  })

  describe('the detail', () => {
    it('gives the packet’s facts, contents and bytes', async () => {
      const { open, facts } = await mountList([heard('a')], {
        firstHeardAt: NOW,
        lastHeardAt: NOW + 250,
        details: { signature_valid: true },
        hearings: [
          meshHearing({ rawHex: '1141aabbff' }),
          meshHearing({ path: ['aabb'], rawHex: '00' }),
        ],
      })
      await open()
      expect(facts()).toEqual({
        'First heard': dateAndTime(NOW),
        'Spread over': '250 ms',
        'Hop names': '2 bytes each',
        'Packet hash': 'a',
        'Signature valid': 'Yes',
        Header: '11',
        'Path length': '41',
        Path: 'aa bb',
        Payload: 'ff',
      })
    })

    it('leaves out what a packet heard once, directly, doesn’t have', async () => {
      const { list, open, facts } = await mountList([heard('a')])
      await open()
      expect(Object.keys(facts())).toEqual(['First heard', 'Packet hash'])
      expect(list.findAll('h3').map((heading) => heading.text())).toEqual(['Heard by 1'])
    })

    it('copes with a packet whose hearings have gone', async () => {
      const { list, open, facts } = await mountList([heard('a')], { hearings: [] })
      await open()
      expect(Object.keys(facts())).toEqual(['First heard', 'Packet hash'])
      expect(list.findAll('.mesh-hearing')).toHaveLength(0)
    })

    it('gives each hearing’s delay, readings, path and doubts', async () => {
      const observer = routeStop('ob', null, { kind: 'observer', name: 'Shed' })
      const doubtful = routeStop('cc', null, {
        namedAs: 'c',
        ambiguous: true,
        candidates: [
          { publicKey: 'cc', name: 'Dale' },
          { publicKey: 'c0c0c0c0c0', name: null },
        ],
      })
      const { list, open } = await mountList([heard('a')], {
        firstHeardAt: NOW,
        hearings: [
          meshHearing({ observer, receivedAt: NOW, snr: 0, rssi: -90, route: travelled(HILLTOP) }),
          meshHearing({
            observer,
            receivedAt: NOW + 120,
            route: travelled(doubtful, routeStop(null, null, { namedAs: 'ee' })),
          }),
        ],
      })
      await open()
      const [first, second] = list.findAll('.mesh-hearing').map(({ element }) => element)
      expect(visibleText(first!)).toBe('ShedFirst SNR 0 dB · RSSI -90 dBm · 1 hopHilltop')
      expect(first!.querySelector('ul')).toBeNull()
      expect(visibleText(second!.children[0]!)).toBe('Shed+120 ms')
      expect(visibleText(second!.children[1]!)).toBe('SNR – · RSSI – · 2 hops')
      expect([...second!.querySelectorAll('li')].map(visibleText)).toEqual([
        '⚠ c: may be Dale, c0c0c0c0, or a node not heard yet',
        '⚠ ee: no known node fits',
      ])
    })

    it('lists five hearings, and the rest when asked', async () => {
      const { list, open, button } = await mountList([heard('a')], {
        hearings: Array.from({ length: 6 }, () => meshHearing()),
      })
      await open()
      expect(list.findAll('.mesh-hearing')).toHaveLength(5)
      await button('Show all 6')!.trigger('click')
      expect(list.findAll('.mesh-hearing')).toHaveLength(6)
      expect(button('Show all 6')).toBeUndefined()
    })

    it('asks the map to replay the packet', async () => {
      const onRequest = vi.fn()
      useMeshStore().onMapRequest(onRequest)
      const hearings = [meshHearing({ route: travelled(HILLTOP) })]
      const { open, button } = await mountList([heard('a')], { hearings })
      await open()
      await button('Replay on map')!.trigger('click')
      expect(onRequest).toHaveBeenCalledExactlyOnceWith({
        kind: 'replay',
        packet: meshPacketDetail('a', { hearings }),
      })
    })

    it('says why a packet with no place known can’t be replayed', async () => {
      const { list, open, button } = await mountList([heard('a')])
      await open()
      expect(button('Replay on map')!.attributes('disabled')).toBeDefined()
      expect(list.text()).toContain('No place on its path is known.')
    })
  })

  describe('a long log', () => {
    const many = Array.from({ length: 101 }, (_unused, index) =>
      heard(`p${index}`, { receivedAt: NOW - index }),
    )

    it('lists a hundred rows, more on request, then says older ones exist', async () => {
      const { list, headers, button } = await mountList(many, {}, true)
      const note = 'Older packets aren’t listed. Use a filter to find them.'
      expect(headers()).toHaveLength(100)
      expect(list.text()).not.toContain(note)
      await button('Show more')!.trigger('click')
      expect(headers()).toHaveLength(101)
      expect(button('Show more')).toBeUndefined()
      expect(list.text()).toContain(note)
    })

    it('shows neither with nothing listed', async () => {
      const { list } = await mountList([], {}, true)
      expect(list.text()).toBe('')
      expect(list.find('ul').exists()).toBe(false)
    })
  })
})
