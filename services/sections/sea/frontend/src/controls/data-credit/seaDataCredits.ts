/**
 * Credits for the ship data on the Sea map, one per kind of Open Waters source.
 *
 * Open Waters relays several upstream feeds, each under its own licence, and
 * tags every event with the `source` that heard it (kept on each vessel record).
 * Its licence FAQ (https://openwaters.io/ais/faq/license/) asks a map to credit
 * every source in view, in the map's attribution control, using the wording
 * below. Only Open Waters data is credited: off grid the vessels come from the
 * operator's own radio (`sdr`), and SeaDataCreditLayer shows nothing at all.
 * Keep this list in step with NOTICE and ADR 0010.
 */
export interface SeaDataCredit {
  /** Stable id, used to name the map source that carries the credit. */
  id: string
  /** The credit as MapLibre shows it on the map (HTML, links open a new tab). */
  attribution: string
}

/** Wraps `text` in a link that opens `href` in a new tab, as map credits do. */
function creditLink(href: string, text: string): string {
  return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`
}

export const SEA_DATA_CREDITS = {
  kystverket: {
    id: 'kystverket',
    attribution: `Contains data under the ${creditLink('https://data.norge.no/nlod/en/2.0', 'NLOD 2.0')} distributed by the Norwegian Coastal Administration`,
  },
  barentswatch: {
    id: 'barentswatch',
    attribution: `Data delivered by BarentsWatch. AIS data from the Norwegian Coastal Administration under ${creditLink('https://data.norge.no/nlod/en/2.0', 'NLOD 2.0')}`,
  },
  // CC BY 4.0 asks for changes to be indicated: Sentinel decodes, filters and
  // re-projects the positions it draws.
  digitraffic: {
    id: 'digitraffic',
    attribution: `Source: Fintraffic / digitraffic.fi, license ${creditLink('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')} (modified)`,
  },
  aishub: {
    id: 'aishub',
    attribution: `Data: ${creditLink('https://www.aishub.net/terms', 'AISHub contributors')}`,
  },
  volunteers: {
    id: 'volunteers',
    attribution: `Contains information from the Open Waters AIS volunteer database, available under the ${creditLink('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL 1.0')}`,
  },
  // Any other Open Waters source (one it adds later, or one that publishes no
  // credit wording): credit the relay itself.
  openWaters: {
    id: 'open-waters',
    attribution: creditLink('https://openwaters.io/ais/', 'Open Waters AIS'),
  },
} as const satisfies Record<string, SeaDataCredit>

/** Source prefixes of volunteer receivers: stations, UDP feeders, relays. */
const VOLUNTEER_SOURCE_PREFIXES = ['station:', 'udp:', 'mmsi:', 'peer:'] as const

/** Open feeds Open Waters names by their own id. */
const OPEN_FEED_CREDITS: Readonly<Record<string, SeaDataCredit>> = {
  kystverket: SEA_DATA_CREDITS.kystverket,
  barentswatch: SEA_DATA_CREDITS.barentswatch,
  digitraffic: SEA_DATA_CREDITS.digitraffic,
  aishub: SEA_DATA_CREDITS.aishub,
}

/**
 * The credit one vessel's `source` calls for, or null when it needs none: off
 * grid (`sdr`) and records with no source (cached before sources were kept).
 */
export function creditForSource(source: string | null | undefined): SeaDataCredit | null {
  if (!source || source === 'sdr') return null
  const openFeedCredit = OPEN_FEED_CREDITS[source]
  if (openFeedCredit) return openFeedCredit
  if (VOLUNTEER_SOURCE_PREFIXES.some((prefix) => source.startsWith(prefix))) {
    return SEA_DATA_CREDITS.volunteers
  }
  return SEA_DATA_CREDITS.openWaters
}

/** The distinct credits the given sources call for, in a stable order. */
export function creditsForSources(sources: Iterable<string | null | undefined>): SeaDataCredit[] {
  const wanted = new Set<string>()
  for (const source of sources) {
    const credit = creditForSource(source)
    if (credit) wanted.add(credit.id)
  }
  return Object.values(SEA_DATA_CREDITS).filter((credit) => wanted.has(credit.id))
}
