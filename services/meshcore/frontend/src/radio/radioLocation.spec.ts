import { describe, expect, it } from 'vitest'
import { coordinateText, parseCoordinate } from './radioLocation'

describe('parseCoordinate', () => {
  it.each([
    ['54.978312', 54.978312],
    [' -1.6 ', -1.6],
    ['+3', 3],
    ['.5', 0.5],
    ['5.', 5],
    ['90', 90],
    ['-90', -90],
  ])('reads “%s”', (text, degrees) => {
    expect(parseCoordinate(text, 90)).toBe(degrees)
  })

  it.each(['', ' ', '.', '-', 'north', '1,5', '1e1', '54N', '90.1', '-90.1'])(
    'refuses “%s”',
    (text) => {
      expect(parseCoordinate(text, 90)).toBeNull()
    },
  )
})

it.each([
  [54.97831200000001, '54.978312'],
  [-1.6, '-1.6'],
  [3, '3'],
])('shows %s as “%s”', (degrees, text) => {
  expect(coordinateText(degrees)).toBe(text)
})
