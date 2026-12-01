import { describe, expect, it } from 'vitest'
import {
  FADING_ORBITS,
  TRACK_FADE_START_OPACITY,
  trackFadeGradient,
  trackFadeOpacity,
  type FadingOrbit,
} from './trackFade'

/** A gradient's stops as [progress, colour] pairs. */
function stops(orbit: FadingOrbit, colour = '#c8ff00'): Array<[number, string]> {
  const expression = trackFadeGradient(colour, orbit) as unknown[]
  expect(expression.slice(0, 3)).toEqual(['interpolate', ['linear'], ['line-progress']])
  const pairs: Array<[number, string]> = []
  for (let index = 3; index < expression.length; index += 2) {
    pairs.push([expression[index] as number, expression[index + 1] as string])
  }
  return pairs
}

/** The alpha of an `rgba(r, g, b, a)` colour. */
const alphaOf = (colour: string): number => Number(/, ([\d.]+)\)$/.exec(colour)![1])

describe('trackFadeOpacity', () => {
  it('starts at the old current orbit’s opacity and ends at nothing', () => {
    expect(trackFadeOpacity(0)).toBe(TRACK_FADE_START_OPACITY)
    expect(TRACK_FADE_START_OPACITY).toBe(0.8)
    expect(trackFadeOpacity(1)).toBe(0)
  })

  it('eases: halfway at the middle, flat at both ends', () => {
    expect(trackFadeOpacity(0.5)).toBeCloseTo(0.4)
    // A smoothstep barely moves over its first and last hundredth.
    expect(TRACK_FADE_START_OPACITY - trackFadeOpacity(0.01)).toBeLessThan(0.001)
    expect(trackFadeOpacity(0.99)).toBeLessThan(0.001)
  })

  it('never rises along the track', () => {
    for (let step = 1; step <= 100; step++) {
      expect(trackFadeOpacity(step / 100)).toBeLessThanOrEqual(trackFadeOpacity((step - 1) / 100))
    }
  })

  it('holds its ends outside 0-1', () => {
    expect(trackFadeOpacity(-0.5)).toBe(TRACK_FADE_START_OPACITY)
    expect(trackFadeOpacity(1.5)).toBe(0)
  })
})

describe('trackFadeGradient', () => {
  it('covers each orbit’s whole length, from progress 0 to 1', () => {
    for (const orbit of FADING_ORBITS) {
      const pairs = stops(orbit)
      expect(pairs[0]![0]).toBe(0)
      expect(pairs.at(-1)![0]).toBe(1)
      for (let index = 1; index < pairs.length; index++) {
        expect(pairs[index]![0]).toBeGreaterThan(pairs[index - 1]![0])
      }
    }
  })

  it('draws the colour given, as rgba', () => {
    expect(stops(1)[0]![1]).toBe('rgba(200, 255, 0, 0.8)')
    expect(stops(1, '#10131d')[0]![1]).toBe('rgba(16, 19, 29, 0.8)')
  })

  it('starts orbit 1 at full strength and ends orbit 3 at nothing', () => {
    expect(alphaOf(stops(1)[0]![1])).toBe(0.8)
    expect(alphaOf(stops(3).at(-1)![1])).toBe(0)
  })

  it('hands over at each join at exactly the same opacity, so no step shows', () => {
    expect(stops(1).at(-1)![1]).toBe(stops(2)[0]![1])
    expect(stops(2).at(-1)![1]).toBe(stops(3)[0]![1])
    // Each third is its share of the one overall fade.
    expect(alphaOf(stops(2)[0]![1])).toBeCloseTo(trackFadeOpacity(1 / 3), 4)
    expect(alphaOf(stops(3)[0]![1])).toBeCloseTo(trackFadeOpacity(2 / 3), 4)
  })

  it('fades without a big jump between neighbouring stops', () => {
    const alphas = FADING_ORBITS.flatMap((orbit) =>
      stops(orbit).map(([, colour]) => alphaOf(colour)),
    )
    for (let index = 1; index < alphas.length; index++) {
      expect(alphas[index]!).toBeLessThanOrEqual(alphas[index - 1]!)
      expect(alphas[index - 1]! - alphas[index]!).toBeLessThan(0.06)
    }
  })
})
