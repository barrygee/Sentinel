import { describe, expect, it } from 'vitest'
import { clipLineToBounds, clipRingToBounds } from './clipToBounds'

const WINDOW = { west: 0, south: 0, east: 10, north: 10 }

describe('clipLineToBounds', () => {
  it('keeps a line that is inside as it is', () => {
    const line: [number, number][] = [
      [1, 1],
      [5, 5],
      [9, 1],
    ]
    expect(clipLineToBounds(line, WINDOW)).toEqual([line])
  })

  it('cuts a line where it crosses the window', () => {
    expect(
      clipLineToBounds(
        [
          [-5, 5],
          [15, 5],
        ],
        WINDOW,
      ),
    ).toEqual([
      [
        [0, 5],
        [10, 5],
      ],
    ])
  })

  it('gives two pieces for a line that leaves and comes back', () => {
    expect(
      clipLineToBounds(
        [
          [2, 5],
          [2, 15],
          [8, 15],
          [8, 5],
        ],
        WINDOW,
      ),
    ).toEqual([
      [
        [2, 5],
        [2, 10],
      ],
      [
        [8, 10],
        [8, 5],
      ],
    ])
  })

  it('gives nothing for a line that misses, even when it passes a corner', () => {
    expect(
      clipLineToBounds(
        [
          [-6, 5],
          [5, 16],
        ],
        WINDOW,
      ),
    ).toEqual([])
  })
})

describe('clipRingToBounds', () => {
  it('cuts a square that hangs over a corner', () => {
    const corners = clipRingToBounds(
      [
        [5, 5],
        [15, 5],
        [15, 15],
        [5, 15],
      ],
      WINDOW,
    )
    expect(corners).toHaveLength(4)
    expect(corners).toEqual(
      expect.arrayContaining([
        [5, 5],
        [10, 5],
        [10, 10],
        [5, 10],
      ]),
    )
  })

  it('gives nothing for a square outside', () => {
    expect(
      clipRingToBounds(
        [
          [20, 0],
          [30, 0],
          [30, 5],
        ],
        WINDOW,
      ),
    ).toEqual([])
  })
})
