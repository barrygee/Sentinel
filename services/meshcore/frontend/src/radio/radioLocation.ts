/** The most decimal places the radio keeps, about 10 cm. */
const RADIO_DECIMALS = 6

/** A coordinate as it is shown for editing: no more digits than the radio keeps. */
export function coordinateText(degrees: number): string {
  return String(Number(degrees.toFixed(RADIO_DECIMALS)))
}

/** The degrees in `text`, or null when it isn't a number from `-limit` to `limit`. */
export function parseCoordinate(text: string, limit: number): number | null {
  const trimmed = text.trim()
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return null
  const degrees = Number(trimmed)
  return Math.abs(degrees) <= limit ? degrees : null
}
