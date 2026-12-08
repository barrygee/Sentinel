import { describe, it, expect } from 'vitest'
import {
  aprsCallsignError,
  aprsIsServerError,
  aprsKissServerError,
  DEFAULT_KISS_TCP_PORT,
  refreshIntervalInForce,
  REFRESH_INTERVAL_MAX_S,
  REFRESH_INTERVAL_MIN_S,
} from './aprsIs'

/**
 * The client-side twins of `backend/platform/aprs_is_settings.py`. The server
 * and callsign go into the plain-text APRS-IS login line, so the important
 * cases are the ones that would smuggle a second command into it: spaces,
 * line breaks, schemes and over-long logins must all be refused here, before
 * APPLY stages them.
 */

describe('aprsIsServerError', () => {
  it.each(['', '   '])('accepts blank (%j), meaning the default rotation', (text) => {
    expect(aprsIsServerError(text)).toBeNull()
  })

  it.each(['rotate.aprs2.net:14580', 'euro.aprs2.net:14580', '192.168.1.5:1', '  a.b:65535  '])(
    'accepts host:port %j',
    (text) => {
      expect(aprsIsServerError(text)).toBeNull()
    },
  )

  it.each([
    'rotate.aprs2.net',
    'rotate.aprs2.net:',
    'rotate.aprs2.net:0',
    'rotate.aprs2.net:65536',
    'tcp://rotate.aprs2.net:14580',
    'rotate.aprs2.net:14580/path',
    'rotate aprs2.net:14580',
    'rotate.aprs2.net:14580\nfilter r/0/0/1',
    'user@host:14580',
    '-host:14580',
  ])('refuses %j', (text) => {
    expect(aprsIsServerError(text)).toBe('Use host:port, e.g. rotate.aprs2.net:14580')
  })
})

describe('aprsKissServerError', () => {
  it.each(['', '   '])('accepts blank (%j), meaning no TNC', (text) => {
    expect(aprsKissServerError(text)).toBeNull()
  })

  it.each(['192.168.1.20:8001', 'direwolf.local:8001', ' tnc:1 ', 'pi:65535'])(
    'accepts host:port %j',
    (text) => {
      expect(aprsKissServerError(text)).toBeNull()
    },
  )

  it.each([
    '192.168.1.20',
    'tnc:',
    'tnc:0',
    'tnc:65536',
    'tcp://tnc:8001',
    'tnc:8001/x',
    'my tnc:8001',
    'tnc:8001\nx',
  ])('refuses %j, with Direwolf’s port as the example', (text) => {
    expect(aprsKissServerError(text)).toBe(
      `Use host:port, e.g. 192.168.1.20:${DEFAULT_KISS_TCP_PORT}`,
    )
    expect(DEFAULT_KISS_TCP_PORT).toBe(8001)
  })
})

describe('aprsCallsignError', () => {
  it.each(['', '  '])('accepts blank (%j), meaning a generated read-only login', (text) => {
    expect(aprsCallsignError(text)).toBeNull()
  })

  it.each(['M0ABC', 'm0abc', 'M0ABC-9', 'M0ABC-15', '2E0XYZ-10', 'G4ABC-WX', 'ABC', 'M0ABC-16'])(
    'accepts %j (case-insensitive, optional SSID of up to two characters)',
    (text) => {
      expect(aprsCallsignError(text)).toBeNull()
    },
  )

  it.each([
    'AB',
    'ABCDEFG',
    'M0ABC-',
    'M0ABC-ABC',
    'M0 ABC',
    'M0ABC\npass 1',
    'M0/ABC',
    '2E0XYZ-WX1',
  ])('refuses %j', (text) => {
    expect(aprsCallsignError(text)).toBe(
      'Use a callsign with an optional SSID, e.g. M0ABC or M0ABC-10',
    )
  })

  it('refuses a login over nine characters even when the pattern would fit', () => {
    // 6 + "-" + 2 = 9 is the limit; "2E0XYZ-10" is fine, one more is not.
    expect(aprsCallsignError('2E0XYZ-10')).toBeNull()
    expect(aprsCallsignError('2E0XYZ-100')).not.toBeNull()
  })
})

describe('refreshIntervalInForce', () => {
  it('rounds a stored number to whole seconds', () => {
    expect(refreshIntervalInForce(12.4)).toBe(12)
    expect(refreshIntervalInForce(12.6)).toBe(13)
  })

  it('clamps into the bounds the backend accepts', () => {
    expect(refreshIntervalInForce(1)).toBe(REFRESH_INTERVAL_MIN_S)
    expect(refreshIntervalInForce(600)).toBe(REFRESH_INTERVAL_MAX_S)
    expect(refreshIntervalInForce(REFRESH_INTERVAL_MIN_S)).toBe(5)
    expect(refreshIntervalInForce(REFRESH_INTERVAL_MAX_S)).toBe(60)
  })

  it.each([null, undefined, '10', Number.NaN, Number.POSITIVE_INFINITY, true])(
    'returns null for %j, which is not a usable number',
    (value) => {
      expect(refreshIntervalInForce(value)).toBeNull()
    },
  )
})
