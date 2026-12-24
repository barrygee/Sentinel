import type { AprsStation } from '../stores/comms'

/**
 * The APRS types the FILTER rail filters by, like Sea's vessel families:
 * `all`, then one per kind of plotted entry. Each entry has exactly one type,
 * so the buttons split the map without overlap — an object or item is an
 * OBJECT whatever it reports; a station is WEATHER if it sends weather or
 * shows the weather-station symbol, else TELEMETRY if it sends telemetry, else
 * a plain STATION.
 */
export const APRS_CATEGORIES = ['all', 'station', 'weather', 'object', 'telemetry'] as const
export type AprsCategory = (typeof APRS_CATEGORIES)[number]

/** Rail labels, worded as the other sections word theirs ("ALL VESSELS"). */
export const APRS_CATEGORY_LABELS: Record<AprsCategory, string> = {
  all: 'ALL APRS',
  station: 'STATIONS',
  weather: 'WEATHER',
  object: 'OBJECTS & ITEMS',
  telemetry: 'TELEMETRY',
}

export function isAprsCategory(value: unknown): value is AprsCategory {
  return (APRS_CATEGORIES as readonly unknown[]).includes(value)
}

/**
 * Whether an APRS symbol (table or overlay character, then code) is the
 * weather station. Its code is `_` in either table and with any overlay
 * (`/_`, `\_`, `L_`), and the list already names such a station "Weather
 * station" — so it belongs under WEATHER before its first weather report.
 */
function isWeatherSymbol(symbol: string | null): boolean {
  return symbol?.[1] === '_'
}

/** The one type an entry belongs to (never `all`). */
export function aprsCategoryOf(entry: AprsStation): Exclude<AprsCategory, 'all'> {
  if (entry.kind !== 'station') return 'object'
  if (entry.weather || isWeatherSymbol(entry.symbol)) return 'weather'
  if (entry.telemetry) return 'telemetry'
  return 'station'
}

/** Whether an entry shows under the chosen rail type. */
export function matchesAprsCategory(entry: AprsStation, category: AprsCategory): boolean {
  return category === 'all' || aprsCategoryOf(entry) === category
}

/** The FILTER rail id of the APRS parent button, above its type buttons. */
export const APRS_PARENT_TAB_ID = 'aprs'

/** The prefix of an APRS type's FILTER rail button id: `aprs:all`, `aprs:weather`, … */
export const APRS_TAB_PREFIX = 'aprs:'

/** The APRS type an `aprs:<type>` rail button id names, or null for any other id. */
export function aprsCategoryOfTab(tabId: string): AprsCategory | null {
  if (!tabId.startsWith(APRS_TAB_PREFIX)) return null
  const category = tabId.slice(APRS_TAB_PREFIX.length)
  return isAprsCategory(category) ? category : null
}
