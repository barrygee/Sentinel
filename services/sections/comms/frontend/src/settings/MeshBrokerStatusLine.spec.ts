import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import type { MeshSourceStatus } from '@sentinel/meshcore/api/meshTypes'
import MeshBrokerStatusLine from './MeshBrokerStatusLine.vue'

/** A saved broker's connection, in words. What matters: each state reads differently, and a failure says why. */

const LAST_PACKET_AT = 1_800_000_000_000
const LAST_HEARD = new Date(LAST_PACKET_AT).toLocaleTimeString()

function line(fields: Partial<MeshSourceStatus>) {
  const status: MeshSourceStatus = {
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
  return mount(MeshBrokerStatusLine, { props: { status } })
}

describe('MeshBrokerStatusLine', () => {
  it.each<[Partial<MeshSourceStatus>, string]>([
    [{ state: 'disabled' }, 'Off'],
    [{ state: 'connecting' }, 'Connecting…'],
    [{ state: 'live' }, 'Connected. No packets yet'],
    [{ packets: 1, lastPacketAt: LAST_PACKET_AT }, `Connected. 1 packet, last at ${LAST_HEARD}`],
    [
      { packets: 1234, lastPacketAt: LAST_PACKET_AT },
      `Connected. ${(1234).toLocaleString()} packets, last at ${LAST_HEARD}`,
    ],
    [
      { state: 'reconnecting', error: 'wrong username or password', packets: 5 },
      'Not connected: wrong username or password. Trying again',
    ],
    [{ state: 'reconnecting' }, 'Not connected: no answer. Trying again'],
  ])('reads %j as “%s”', (fields, text) => {
    expect(line(fields).text()).toBe(text)
  })

  it('stands out only when it failed', () => {
    expect(line({ state: 'reconnecting' }).classes()).toContain('mesh-broker-status--failed')
    expect(line({ state: 'live' }).classes()).not.toContain('mesh-broker-status--failed')
  })

  it('has no accessibility violations', async () => {
    expect(
      await axe(line({ state: 'reconnecting' }).element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
