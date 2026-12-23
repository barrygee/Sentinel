/**
 * The numbers that name a cell inside a lettered 100 km square. MGRS, USNG and
 * the British National Grid all count them the same way.
 */

/** Side of a lettered square, metres. */
export const SQUARE_SIZE = 100000

/** Digits each for easting and northing: none is the 100 km square, 5 is 1 m. */
export type SquareDigits = 0 | 1 | 2 | 3 | 4 | 5

/** The remainder of a division, never negative. */
export function positiveRemainder(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * An easting's or northing's digits inside its 100 km square. Cut short rather
 * than rounded, so the reference names the cell the point is in.
 */
export function digitsWithinSquare(metres: number, digits: SquareDigits): string {
  if (digits === 0) return ''
  const cellSize = SQUARE_SIZE / 10 ** digits
  const cellIndex = Math.floor(positiveRemainder(metres, SQUARE_SIZE) / cellSize)
  return String(cellIndex).padStart(digits, '0')
}
