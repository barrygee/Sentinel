import { describe, expect, it } from 'vitest'
import { densifyProjectedLine } from './densifyProjectedLine'

/** A stand-in inverse projection: metres to thousandths, bent by the northing. */
const toLongitudeLatitude = (easting: number, northing: number): [number, number] => [
  easting / 1000 + (northing / 1000) ** 2,
  northing / 1000,
]

describe('densifyProjectedLine', () => {
  it('samples the line evenly in the grid, then converts every sample', () => {
    expect(densifyProjectedLine([1000, 0], [1000, 4000], 4, toLongitudeLatitude)).toEqual([
      [1, 0],
      [2, 1],
      [5, 2],
      [10, 3],
      [17, 4],
    ])
  })

  it('steps along both axes of a slanting line', () => {
    const straight = (easting: number, northing: number): [number, number] => [easting, northing]
    expect(densifyProjectedLine([0, 10], [4, 0], 2, straight)).toEqual([
      [0, 10],
      [2, 5],
      [4, 0],
    ])
  })

  it('always draws the two ends', () => {
    expect(densifyProjectedLine([0, 0], [1000, 1000], 0, toLongitudeLatitude)).toEqual([
      [0, 0],
      [2, 1],
    ])
  })
})
