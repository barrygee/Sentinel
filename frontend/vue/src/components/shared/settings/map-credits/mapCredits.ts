/**
 * The map data credits listed in the footnote at the end of Settings › App Settings.
 *
 * The maps show a short credit when they load and hide it once the user moves
 * the map (`hideMapCreditOnFirstMove` in map-kit). OpenStreetMap's attribution
 * guidelines allow that only if the licence details stay findable in the app,
 * so this list is that place. Keep it in step with the map styles' `attribution`
 * strings and the "Map credits" section of NOTICE.
 */
export interface MapCredit {
  /** Who to credit, as shown on the map. */
  name: string
  /** Where their licence or attribution details live. */
  href: string
  /** What Sentinel uses from them, and under which licence. */
  covers: string
}

export const MAP_CREDITS: readonly MapCredit[] = [
  {
    name: '© OpenStreetMap contributors',
    href: 'https://www.openstreetmap.org/copyright',
    covers: 'All basemap data, online and off grid. Open Database License (ODbL) 1.0.',
  },
  {
    name: '© OpenMapTiles',
    href: 'https://www.openmaptiles.org/',
    covers: 'The tile schema of the online map, served by OpenFreeMap. CC BY 4.0.',
  },
  {
    name: 'Protomaps',
    href: 'https://protomaps.com',
    covers: 'The off-grid map tiles, built from OpenStreetMap data.',
  },
  {
    name: '© ONS, OS (OGL)',
    href: 'https://www.ons.gov.uk/methodology/geography/licences',
    covers:
      'National Park outlines: Office for National Statistics, Open Government Licence v3.0. Contains OS data © Crown copyright and database right 2022.',
  },
  {
    name: '© Mapterhorn',
    href: 'https://mapterhorn.com/attribution/',
    covers: 'Terrain contours, built from national elevation datasets listed on its page.',
  },
  // The Sea map's ship data, credited per source while those ships are on
  // screen (sentinel_sea's controls/data-credit/seaDataCredits.ts).
  {
    name: 'Open Waters AIS',
    href: 'https://openwaters.io/ais/faq/license/',
    covers:
      'Ships on the Sea map, online. Volunteer receivers: Open Waters AIS volunteer database, Open Database License (ODbL) 1.0. AISHub: AISHub contributors.',
  },
  {
    name: 'Norwegian Coastal Administration',
    href: 'https://data.norge.no/nlod/en/2.0',
    covers:
      'Ships from Kystverket and BarentsWatch (data delivered by BarentsWatch), Norwegian Licence for Open Government Data (NLOD) 2.0.',
  },
  {
    name: 'Fintraffic / digitraffic.fi',
    href: 'https://www.digitraffic.fi/en/terms-of-service/',
    covers: 'Ships from Digitraffic, CC BY 4.0. Sentinel decodes and filters them for the map.',
  },
]
