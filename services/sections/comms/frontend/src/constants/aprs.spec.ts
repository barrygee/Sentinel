import { describe, it, expect } from 'vitest'
import { DARK_COUNT_RING } from '@sentinel/map-kit/map-cluster/mapCluster'
import { APRS_ACCENT_COLOR, COMMS_COUNT_RING } from './aprs'

/**
 * Invariants for the APRS label palette. The check against the shell's sidebar
 * and template.css lives with the SPA (aprsPaletteInvariant.spec.ts), since it
 * reads the shell's own files.
 */
describe('APRS label palette', () => {
  it('keeps label text and glyphs white, so colour stays meaningful on the maps', () => {
    // The Air domain uses hue to signal military / civil / emergency; Comms must
    // not introduce a competing accent.
    expect(APRS_ACCENT_COLOR).toBe('#ffffff')
  })

  // Every Comms layer's groups (APRS stations, repeaters) share one look, so a
  // group reads the same whichever layer it belongs to.
  describe('Comms count-marker ring', () => {
    it('rings every Comms group like SDR host site groups', () => {
      expect(COMMS_COUNT_RING).toBe(DARK_COUNT_RING)
    })

    it('keeps the ring translucent so the map shows through', () => {
      const alpha = Number(COMMS_COUNT_RING.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1])
      expect(alpha).toBeGreaterThan(0)
      expect(alpha).toBeLessThan(1)
    })
  })
})
