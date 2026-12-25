import { describe, expect, it } from 'vitest'
import type { MeshRouteType } from '../api/meshTypes'
import { packetBytes } from './packetBytes'

/** A packet's bytes, split where MeshCore splits them. */

const asText = (rawHex: string, routeType: MeshRouteType = 'flood') =>
  packetBytes(rawHex, routeType).map(({ label, hex }) => `${label}: ${hex}`)

describe('packetBytes', () => {
  it.each([
    ['one byte a hop', '1102aabbcafe', ['Path length: 02', 'Path: aa bb']],
    ['two bytes a hop', '1142aabbccddcafe', ['Path length: 42', 'Path: aa bb cc dd']],
    ['three bytes a hop', '1181aabbcccafe', ['Path length: 81', 'Path: aa bb cc']],
    ['no hops', '1100cafe', ['Path length: 00']],
  ])('finds a path with %s', (_label, rawHex, path) => {
    expect(asText(rawHex)).toEqual(['Header: 11', ...path, 'Payload: ca fe'])
  })

  it.each(['transport_flood', 'transport_direct'] as const)(
    'finds the transport codes of a %s packet',
    (routeType) => {
      expect(asText('100102030400ff', routeType)).toEqual([
        'Header: 10',
        'Transport codes: 01 02 03 04',
        'Path length: 00',
        'Payload: ff',
      ])
    },
  )

  it('shows what there is of a packet cut short', () => {
    expect(asText('')).toEqual([])
    expect(asText('11')).toEqual(['Header: 11'])
    expect(asText('1103aa')).toEqual(['Header: 11', 'Path length: 03', 'Path: aa'])
  })
})
