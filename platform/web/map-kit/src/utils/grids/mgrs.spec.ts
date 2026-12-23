import { describe, expect, it } from 'vitest'
import { mgrsReferenceForPosition } from './mgrs'
import type { SquareDigits } from './squareDigits'

describe('mgrsReferenceForPosition', () => {
  // From GEOTRANS, the US NGA's reference implementation (the `mgrs` Python package).
  it.each([
    ['Greenwich', -0.0014, 51.4778, '30U YC 0822 0722'],
    ['the Eiffel Tower', 2.2945, 48.8584, '31U DQ 4825 1195'],
    ['the Statue of Liberty', -74.0445, 40.6892, '18T WL 8073 0469'],
    ['the Sydney Opera House', 151.2153, -33.8568, '56H LH 3490 5228'],
    ['Bergen, in the widened 32V', 5.32, 60.39, '32V KN 9723 0051'],
    ['Longyearbyen, in the widened 33X', 15.63, 78.22, '33X WG 1435 8299'],
    ['Quito, just south of the equator', -78.51, -0.21, '17M QV 7716 7676'],
  ])('%s', (_place, longitude, latitude, reference) => {
    expect(mgrsReferenceForPosition(longitude, latitude)).toBe(reference)
  })

  it.each<[SquareDigits, string]>([
    [0, '31U DQ'],
    [1, '31U DQ 4 1'],
    [2, '31U DQ 48 11'],
    [3, '31U DQ 482 119'],
    [5, '31U DQ 48252 11954'],
  ])('writes %i digits each way, cut short rather than rounded', (digits, reference) => {
    expect(mgrsReferenceForPosition(2.2945, 48.8584, digits)).toBe(reference)
  })

  it('gives only the zone letter at the poles', () => {
    expect(mgrsReferenceForPosition(-10, -85)).toBe('A')
    expect(mgrsReferenceForPosition(10, -85)).toBe('B')
    expect(mgrsReferenceForPosition(-10, 84)).toBe('Y')
    expect(mgrsReferenceForPosition(10, 90)).toBe('Z')
  })

  it('treats 180° E and 180° W as the same place', () => {
    expect(mgrsReferenceForPosition(180, 10)).toBe(mgrsReferenceForPosition(-180, 10))
  })

  it('refuses a position that is not a number', () => {
    expect(() => mgrsReferenceForPosition(Number.NaN, 0)).toThrow(RangeError)
    expect(() => mgrsReferenceForPosition(0, Number.POSITIVE_INFINITY)).toThrow(RangeError)
  })
})
