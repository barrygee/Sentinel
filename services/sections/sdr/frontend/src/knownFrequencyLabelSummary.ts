/**
 * Summarise a list of saved-frequency names for one waterfall marker that
 * stands for many of them, so a hover reads "PMR446 CH 1–16" rather than
 * sixteen separate lines.
 */

/** A name ending in a number: everything before it, and the number. */
const NUMBERED_LABEL = /^(.*?)(\d+)\s*$/

/**
 * Collapse sorted, de-duplicated whole numbers into ranges: [1, 2, 3, 5] → "1–3, 5".
 * A run of two stays a range ("7–8"), matching how channel blocks are usually written.
 */
function formatNumberRanges(sortedNumbers: readonly number[]): string {
  const ranges: string[] = []
  let rangeStart = sortedNumbers[0]
  let previous = rangeStart
  for (const current of [...sortedNumbers.slice(1), Number.NaN]) {
    if (current === previous + 1) {
      previous = current
      continue
    }
    ranges.push(rangeStart === previous ? String(rangeStart) : `${rangeStart}–${previous}`)
    rangeStart = current
    previous = current
  }
  return ranges.join(', ')
}

/**
 * Group names that differ only by a trailing number ("PMR446 Ch 1" … "PMR446 Ch 16")
 * into one line per shared prefix, with the numbers as ranges. Names without a
 * trailing number are kept as they are, duplicates dropped. Lines keep the order
 * in which each prefix or name first appears.
 *
 * @param labels the names, in display order (low to high frequency)
 * @returns one summary line per prefix or un-numbered name
 */
export function summariseKnownFrequencyLabels(labels: readonly string[]): string[] {
  // Keyed by the prefix (numbered names) or the whole name (the rest); a Map
  // keeps first-appearance order.
  const linesByKey = new Map<string, { prefix: string; numbers: Set<number> } | null>()
  for (const label of labels) {
    const match = NUMBERED_LABEL.exec(label)
    if (!match) {
      if (!linesByKey.has(`name:${label}`)) linesByKey.set(`name:${label}`, null)
      continue
    }
    const [, prefix, digits] = match
    const key = `prefix:${prefix}`
    const existing = linesByKey.get(key)
    if (existing) {
      existing.numbers.add(Number(digits))
    } else {
      linesByKey.set(key, { prefix, numbers: new Set([Number(digits)]) })
    }
  }

  const lines: string[] = []
  for (const [key, numbered] of linesByKey) {
    if (numbered === null) {
      lines.push(key.slice('name:'.length))
      continue
    }
    const sortedNumbers = [...numbered.numbers].sort((left, right) => left - right)
    lines.push(`${numbered.prefix}${formatNumberRanges(sortedNumbers)}`)
  }
  return lines
}
