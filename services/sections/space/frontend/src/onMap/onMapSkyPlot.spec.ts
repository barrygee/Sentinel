import { describe, expect, it } from 'vitest'
import type { AccPass } from '../spacePassesUtils'
import {
  currentOrNextPass,
  highlightedNoradId,
  isPassUnderWay,
  liveSkyPointOnPass,
} from './onMapSkyPlot'

/** A pass from `aos` to `los` (ms), with an optional sky track. */
function pass(aos: number, los: number, skyTrack?: AccPass['sky_track']): AccPass {
  return {
    aos_utc: new Date(aos).toISOString(),
    los_utc: new Date(los).toISOString(),
    aos_unix_ms: aos,
    los_unix_ms: los,
    duration_s: (los - aos) / 1000,
    max_elevation_deg: 30,
    max_el_utc: new Date((aos + los) / 2).toISOString(),
    ...(skyTrack ? { sky_track: skyTrack } : {}),
  }
}

describe('currentOrNextPass', () => {
  const past = pass(0, 100)
  const now = pass(200, 300)
  const next = pass(400, 500)

  it('picks the pass under way, inclusive of AOS and LOS', () => {
    expect(currentOrNextPass([past, now, next], 250)).toBe(now)
    expect(currentOrNextPass([past, now, next], 200)).toBe(now)
    expect(currentOrNextPass([past, now, next], 300)).toBe(now)
  })

  it('otherwise picks the next to rise', () => {
    expect(currentOrNextPass([past, now, next], 350)).toBe(next)
  })

  it('is null when every pass is over, or there are none', () => {
    expect(currentOrNextPass([past], 150)).toBeNull()
    expect(currentOrNextPass([], 0)).toBeNull()
  })
})

describe('isPassUnderWay', () => {
  it('is true from AOS to LOS only', () => {
    const p = pass(200, 300)
    expect([199, 200, 250, 300, 301].map((ms) => isPassUnderWay(p, ms))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ])
  })
})

describe('liveSkyPointOnPass', () => {
  // Three samples evenly spaced from AOS (1000) to LOS (3000).
  const TRACK = [
    { az: 270, el: 0 },
    { az: 180, el: 40 },
    { az: 90, el: 0 },
  ]
  const p = pass(1000, 3000, TRACK)

  it('sits on the samples at AOS, half-way and LOS', () => {
    expect(liveSkyPointOnPass(p, 1000)).toEqual({ az: 270, el: 0 })
    expect(liveSkyPointOnPass(p, 2000)).toEqual({ az: 180, el: 40 })
    expect(liveSkyPointOnPass(p, 3000)).toEqual({ az: 90, el: 0 })
  })

  it('eases between the two samples either side', () => {
    expect(liveSkyPointOnPass(p, 1500)).toEqual({ az: 225, el: 20 })
    expect(liveSkyPointOnPass(p, 2500)).toEqual({ az: 135, el: 20 })
  })

  it('goes the short way round across north, both ways', () => {
    const eastward = pass(0, 1000, [
      { az: 350, el: 10 },
      { az: 10, el: 10 },
    ])
    expect(liveSkyPointOnPass(eastward, 500)!.az).toBeCloseTo(0)
    expect(liveSkyPointOnPass(eastward, 250)!.az).toBeCloseTo(355)
    const westward = pass(0, 1000, [
      { az: 10, el: 10 },
      { az: 350, el: 10 },
    ])
    expect(liveSkyPointOnPass(westward, 250)!.az).toBeCloseTo(5)
    expect(liveSkyPointOnPass(westward, 750)!.az).toBeCloseTo(355)
  })

  it('is null outside the pass, or without a usable track', () => {
    expect(liveSkyPointOnPass(p, 999)).toBeNull()
    expect(liveSkyPointOnPass(p, 3001)).toBeNull()
    expect(liveSkyPointOnPass(pass(1000, 3000), 2000)).toBeNull()
    expect(liveSkyPointOnPass(pass(1000, 3000, [{ az: 0, el: 5 }]), 2000)).toBeNull()
  })

  it('sits at AOS for a zero-length pass rather than dividing by zero', () => {
    expect(liveSkyPointOnPass(pass(1000, 1000, TRACK), 1000)).toEqual({ az: 270, el: 0 })
  })
})

describe('highlightedNoradId', () => {
  const IDS = ['61779', '25544', '27607']

  it('prefers the hovered satellite', () => {
    expect(highlightedNoradId(IDS, '27607', '61779')).toBe('27607')
  })

  it('falls back to the selected one when nothing, or something off the map, is hovered', () => {
    expect(highlightedNoradId(IDS, null, '25544')).toBe('25544')
    expect(highlightedNoradId(IDS, '99999', '25544')).toBe('25544')
  })

  it('falls back to the first when the selected one is not on the map either', () => {
    expect(highlightedNoradId(IDS, null, null)).toBe('61779')
    expect(highlightedNoradId(IDS, null, '99999')).toBe('61779')
  })

  it('is null with nothing on the map', () => {
    expect(highlightedNoradId([], '25544', '25544')).toBeNull()
  })
})
