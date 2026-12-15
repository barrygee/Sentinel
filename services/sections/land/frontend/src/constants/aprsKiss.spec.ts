import { describe, it, expect } from 'vitest'
import { aprsKissServerError, DEFAULT_KISS_TCP_PORT } from './aprsKiss'

/** The client-side twin of `backend/platform/aprs_kiss_server.py`. */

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
