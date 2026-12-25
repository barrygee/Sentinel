import { describe, expect, it } from 'vitest'
import {
  meshCompanionErrors,
  meshCompanionPlace,
  newMeshCompanion,
  readMeshCompanion,
  storedMeshCompanion,
  tidyMeshCompanion,
  type MeshCompanion,
} from './meshCompanion'

/**
 * The companion radio setting's shape and checks: the same rules as the backend's
 * `mesh_companion.py`, so a mistake is caught beside its field.
 */

const radio = (fields: Partial<MeshCompanion>): MeshCompanion => ({
  ...newMeshCompanion(),
  ...fields,
})

describe('readMeshCompanion', () => {
  it.each([undefined, null, 'ble'])('reads %s as no radio', (stored) => {
    expect(readMeshCompanion(stored)).toBeNull()
  })

  it('fills in what is missing or null, and keeps the rest', () => {
    expect(
      readMeshCompanion({
        transport: 'tcp',
        tcpHost: 'mesh.lan',
        bleAddress: null,
        enabled: false,
      }),
    ).toEqual(radio({ transport: 'tcp', tcpHost: 'mesh.lan', enabled: false }))
  })
})

describe('tidyMeshCompanion', () => {
  const FILLED = radio({
    bleAddress: 'AA:BB',
    bleName: 'T096',
    serialDevice: ' /dev/ttyUSB0 ',
    tcpHost: ' mesh.lan ',
    tcpPort: 5001,
    readMessages: false,
    enabled: false,
  })
  const KEPT = { readMessages: false, enabled: false }

  it.each<[MeshCompanion['transport'], Partial<MeshCompanion>]>([
    ['ble', { bleAddress: 'AA:BB', bleName: 'T096' }],
    ['serial', { serialDevice: '/dev/ttyUSB0' }],
    ['tcp', { tcpHost: 'mesh.lan', tcpPort: 5001 }],
  ])('keeps only what %s uses', (transport, fields) => {
    expect(tidyMeshCompanion({ ...FILLED, transport })).toEqual(
      radio({ transport, ...fields, ...KEPT }),
    )
  })
})

describe('storedMeshCompanion', () => {
  it('stores blank fields as null and filled ones as they are', () => {
    expect(storedMeshCompanion(newMeshCompanion())).toMatchObject({
      bleAddress: null,
      serialDevice: null,
      tcpHost: null,
    })
    const filled = { bleAddress: 'AA', serialDevice: '/dev/x', tcpHost: 'h' }
    expect(storedMeshCompanion(radio(filled))).toMatchObject(filled)
  })
})

describe('meshCompanionPlace', () => {
  it.each<[Partial<MeshCompanion>, string]>([
    [{ bleAddress: 'AA:BB', bleName: 'T096' }, 'T096'],
    [{ bleAddress: 'AA:BB' }, 'AA:BB'],
    [{ transport: 'serial', serialDevice: '/dev/ttyUSB0' }, '/dev/ttyUSB0'],
    [{ transport: 'tcp', tcpHost: 'mesh.lan' }, 'mesh.lan:5000'],
    [{ transport: 'tcp' }, ''],
  ])('names %o', (fields, place) => {
    expect(meshCompanionPlace(radio(fields))).toBe(place)
  })
})

describe('meshCompanionErrors', () => {
  it.each<[string, Partial<MeshCompanion>, string, string[]]>([
    ['a chosen radio', { bleAddress: 'AA:BB' }, '', []],
    ['a six-digit PIN', { bleAddress: 'AA:BB' }, '012345', []],
    ['no radio and a short PIN', {}, '12345', ['bleAddress', 'pin']],
    ['a PIN with letters', { bleAddress: 'AA:BB' }, '12345a', ['pin']],
    ['a serial device', { transport: 'serial', serialDevice: '/dev/cu.usbmodem1' }, '', []],
    [
      'a path outside /dev',
      { transport: 'serial', serialDevice: '/etc/passwd' },
      '',
      ['serialDevice'],
    ],
    [
      'a climb out of /dev',
      { transport: 'serial', serialDevice: '/dev/../etc' },
      '',
      ['serialDevice'],
    ],
    ['the lowest port', { transport: 'tcp', tcpHost: 'mesh.lan', tcpPort: 1 }, '', []],
    ['the highest port', { transport: 'tcp', tcpHost: 'mesh.lan', tcpPort: 65535 }, '', []],
    ['port 0', { transport: 'tcp', tcpHost: 'mesh.lan', tcpPort: 0 }, '', ['tcpPort']],
    ['port 65536', { transport: 'tcp', tcpHost: 'mesh.lan', tcpPort: 65536 }, '', ['tcpPort']],
    ['part of a port', { transport: 'tcp', tcpHost: 'mesh.lan', tcpPort: 1.5 }, '', ['tcpPort']],
    ['a URL for a host', { transport: 'tcp', tcpHost: 'http://x' }, '', ['tcpHost']],
  ])('checks %s', (_label, fields, pin, wrong) => {
    expect(Object.keys(meshCompanionErrors(radio(fields), pin))).toEqual(wrong)
  })
})
