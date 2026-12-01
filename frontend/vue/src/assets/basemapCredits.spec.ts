import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The basemap styles carry the map credits their data licences require
 * (MapLibre shows each source's `attribution` in the map corner). These checks
 * stop a style edit, or a rerun of `build_light_basemap.py`, from dropping a
 * credit without anyone noticing.
 */

interface StyleSource {
  attribution?: string
}

interface BasemapStyle {
  sources: Record<string, StyleSource>
}

function readStyle(styleName: string): BasemapStyle {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), `../../frontend/assets/${styleName}.json`), 'utf8'),
  ) as BasemapStyle
}

/** The credit's links as `text → href` pairs, parsed the way the browser will. */
function creditLinks(attribution: string | undefined): Record<string, string | null> {
  const body = new DOMParser().parseFromString(attribution ?? '', 'text/html').body
  return Object.fromEntries(
    [...body.querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')]),
  )
}

const OPENSTREETMAP_COPYRIGHT = 'https://www.openstreetmap.org/copyright'

describe('basemap credits', () => {
  // Every basemap is OpenStreetMap data, and OpenStreetMap's licence needs a
  // credit naming it in full, linked to its copyright page.
  it.each(['fiord', 'osm-light', 'fiord-online', 'osm-light-online'])(
    '%s credits OpenStreetMap, linked to its copyright page',
    (styleName) => {
      const links = creditLinks(readStyle(styleName).sources.openmaptiles?.attribution)
      expect(links['© OpenStreetMap']).toBe(OPENSTREETMAP_COPYRIGHT)
    },
  )

  // Online tiles come from OpenFreeMap in the OpenMapTiles schema, whose licence
  // requires a visible "© OpenMapTiles" credit linked to openmaptiles.org.
  it.each(['fiord-online', 'osm-light-online'])('%s also credits OpenMapTiles', (styleName) => {
    const links = creditLinks(readStyle(styleName).sources.openmaptiles?.attribution)
    expect(links['© OpenMapTiles']).toBe('https://www.openmaptiles.org/')
  })

  // Off grid the tiles are Protomaps builds, not OpenMapTiles, so OpenMapTiles
  // must not be credited there.
  it.each(['fiord', 'osm-light'])('%s does not credit OpenMapTiles', (styleName) => {
    const links = creditLinks(readStyle(styleName).sources.openmaptiles?.attribution)
    expect(links).not.toHaveProperty('© OpenMapTiles')
  })

  // The National Park outlines are ONS data under the Open Government Licence:
  // a short credit on the map, linked to the full wording in NOTICE.
  it.each(['fiord', 'osm-light'])(
    '%s credits the National Park outlines, linked to NOTICE',
    (styleName) => {
      const links = creditLinks(readStyle(styleName).sources.national_parks?.attribution)
      expect(links['© ONS, OS (OGL)']).toBe('https://github.com/barrygee/Sentinel/blob/main/NOTICE')
    },
  )

  // Every credit link opens in a new tab without giving that page a handle on
  // Sentinel's window.
  it.each(['fiord', 'osm-light', 'fiord-online', 'osm-light-online'])(
    '%s opens every credit link safely in a new tab',
    (styleName) => {
      const credits = Object.values(readStyle(styleName).sources)
        .map((source) => source.attribution ?? '')
        .join(' ')
      const links = [
        ...new DOMParser().parseFromString(credits, 'text/html').body.querySelectorAll('a'),
      ]
      expect(links.length).toBeGreaterThan(0)
      for (const link of links) {
        expect(link.getAttribute('target')).toBe('_blank')
        expect(link.getAttribute('rel')).toBe('noopener')
      }
    },
  )
})
