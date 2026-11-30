/**
 * The matcher behind the Settings search.
 *
 * A record is an item plus its searchable texts. A query word is found when it
 * appears (case-insensitive substring, so "freq" finds "Frequency") in at least
 * one of the texts, and a record matches only when EVERY word is found, in any
 * order. Matches keep the records' order, so Settings lists results the way
 * its pages do.
 */

/** An item prepared for searching: its texts, lower-cased once up front. */
export interface SearchRecord<Item> {
  item: Item
  lowerCaseTexts: readonly string[]
}

/**
 * Trims, lower-cases, collapses whitespace and splits a query into words.
 *
 * @param query What the reader typed.
 * @returns The words; empty when the query is blank.
 */
export function splitQueryWords(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '')
}

/**
 * Prepares an item for searching. Do this once per item, not per keystroke:
 * the text is lower-cased here so a search is only substring checks.
 *
 * @param item What a match returns.
 * @param texts The item's searchable text; an empty text is fine and never matches.
 */
export function createSearchRecord<Item>(item: Item, texts: readonly string[]): SearchRecord<Item> {
  return { item, lowerCaseTexts: texts.map((text) => text.toLowerCase()) }
}

/**
 * The items whose texts contain every word of the query between them.
 *
 * @param records Records from {@link createSearchRecord}, in source order.
 * @param query What the reader typed.
 * @returns The matching items in source order; empty for a blank query.
 */
export function searchRecords<Item>(
  records: ReadonlyArray<SearchRecord<Item>>,
  query: string,
): Item[] {
  const words = splitQueryWords(query)
  if (words.length === 0) return []
  return records
    .filter((record) =>
      words.every((word) => record.lowerCaseTexts.some((text) => text.includes(word))),
    )
    .map((record) => record.item)
}
