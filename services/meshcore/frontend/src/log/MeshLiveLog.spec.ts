import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import MeshLiveLog from './MeshLiveLog.vue'
import type { MeshSourceStatus, MeshStatus } from '../api/meshTypes'

/**
 * The live log, before packets arrive. What matters: it says why it is empty in
 * terms the operator can act on (still checking, no source, refused settings,
 * or simply nothing heard), as a polite status, under a labelled region.
 */

function status(overrides: Partial<MeshStatus> = {}): MeshStatus {
  return {
    configured: false,
    configError: null,
    bluetoothPinEntry: 'sentinel',
    sources: [],
    ...overrides,
  }
}

function source(fields: Partial<MeshSourceStatus>): MeshSourceStatus {
  return {
    id: 'mqtt:lan',
    kind: 'mqtt',
    label: 'Shed',
    state: 'live',
    error: null,
    packets: 0,
    lastPacketAt: null,
    nextAttemptAt: null,
    passwordSet: false,
    ...fields,
  }
}

const listening = (...sources: Partial<MeshSourceStatus>[]) =>
  status({ configured: true, sources: sources.map(source) })

const emptyMessage = (meshStatus: MeshStatus | null) =>
  mount(MeshLiveLog, { props: { status: meshStatus } })
    .get('[role="status"]')
    .text()

describe('MeshLiveLog', () => {
  it.each([
    ['before the first read', null, 'Checking the MeshCore sources…'],
    ['with no source', status(), 'No MeshCore source is set.'],
    [
      'with refused settings',
      status({ configError: 'bad' }),
      'The MeshCore settings can’t be used.',
    ],
    ['while it connects', listening({ state: 'connecting' }), 'Connecting…'],
    ['with a source but nothing heard', listening({}), 'No packets heard yet.'],
    [
      'with a source it can’t reach',
      listening({ state: 'reconnecting', error: 'the host name was not found' }),
      'Can’t reach Shed: the host name was not found. Trying again.',
    ],
    [
      'with a source that gives no reason',
      listening({ state: 'reconnecting' }),
      'Can’t reach Shed: no answer. Trying again.',
    ],
    [
      'with one source up and another down',
      listening({ state: 'reconnecting' }, {}),
      'No packets heard yet.',
    ],
    [
      'once packets arrive, from any source',
      listening({ packets: 2 }, { packets: 3 }),
      '5 packets heard.',
    ],
  ])('says why it is empty %s', (_label, meshStatus, message) => {
    expect(emptyMessage(meshStatus)).toBe(message)
  })

  it('names its region by its heading', () => {
    const wrapper = mount(MeshLiveLog, { props: { status: null } })
    const region = wrapper.get('section')
    const heading = wrapper.get('h2')
    expect(region.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(heading.text()).toBe('MESH TRAFFIC')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(MeshLiveLog, { props: { status: status() } })
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
