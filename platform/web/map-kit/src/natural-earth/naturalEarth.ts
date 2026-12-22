// Types the `?url` imports below. Referenced here, not only in map-kit's own
// env.d.ts, because every section that uses the map type-checks this file.
/// <reference types="vite/client" />
/**
 * The Natural Earth coastlines and borders: the Space globe paints its Earth
 * from them, and the Offline Maps area map draws them as a world outline when
 * no map tiles have been downloaded yet.
 *
 * The data is the sentinel-site globe's `vec.json`, split in two so the first
 * paint only waits for the small file:
 *   - `naturalEarthGlobal.json` — 50 m land and borders for the whole world;
 *   - `naturalEarthEurope.json` — 10 m detail for Europe, fetched only when the
 *     sharp in-view patch first frames Europe.
 *
 * Each file is `{land, bor, scale}`: base64 Int16Arrays of rings. A ring starts
 * with a two-value header `count = (a[i] << 15) | a[i+1]` and then `count`
 * delta-encoded lon/lat pairs (divide by `scale` for degrees). In `land`, a
 * zero header ends a polygon (its rings fill together, even-odd); `bor` rings
 * are open lines. Natural Earth is public domain.
 *
 * The files are bundled assets (Vite `?url`), so they are served with the app
 * (and the Space section's remote) and work off grid.
 */
import naturalEarthEuropeUrl from '@sentinel/map-kit/natural-earth/data/naturalEarthEurope.json?url'
import naturalEarthGlobalUrl from '@sentinel/map-kit/natural-earth/data/naturalEarthGlobal.json?url'

/** One decoded ring: flat `[lon, lat, lon, lat, …]` in degrees. */
export type Ring = Float32Array

/** A list of rings plus their bounding box `[west, south, east, north]`. */
export interface RingGroup {
  rings: Ring[]
  bounds: [number, number, number, number]
}

/** A decoded set: land polygons and border lines. */
export interface NaturalEarthSet {
  land: RingGroup[]
  borders: RingGroup[]
}

interface EncodedSet {
  land: string
  bor: string
  scale: number
}

function isEncodedSet(value: unknown): value is EncodedSet {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.land === 'string' &&
    typeof candidate.bor === 'string' &&
    typeof candidate.scale === 'number'
  )
}

function base64ToInt16(encoded: string): Int16Array {
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return new Int16Array(bytes.buffer)
}

function ringBounds(rings: Ring[]): [number, number, number, number] {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  for (const ring of rings) {
    for (let index = 0; index < ring.length; index += 2) {
      west = Math.min(west, ring[index]!)
      east = Math.max(east, ring[index]!)
      south = Math.min(south, ring[index + 1]!)
      north = Math.max(north, ring[index + 1]!)
    }
  }
  return [west, south, east, north]
}

/**
 * Decodes one packed ring list.
 *
 * @param asPolygons true for `land` (zero headers group rings into polygons),
 *   false for `bor` (every ring stands alone).
 */
function decodeRings(packed: Int16Array, scale: number, asPolygons: boolean): RingGroup[] {
  const groups: Ring[][] = []
  let currentPolygon: Ring[] = []
  let cursor = 0
  while (cursor < packed.length) {
    const pointCount = (packed[cursor]! << 15) | packed[cursor + 1]!
    cursor += 2
    if (pointCount === 0) {
      if (asPolygons) {
        groups.push(currentPolygon)
        currentPolygon = []
      }
      continue
    }
    const ring = new Float32Array(pointCount * 2)
    let lon = 0
    let lat = 0
    for (let point = 0; point < pointCount; point++) {
      lon += packed[cursor++]!
      lat += packed[cursor++]!
      ring[point * 2] = lon / scale
      ring[point * 2 + 1] = lat / scale
    }
    if (asPolygons) currentPolygon.push(ring)
    else groups.push([ring])
  }
  return groups.map((rings) => ({ rings, bounds: ringBounds(rings) }))
}

/** Decodes a set from its JSON form; throws on a malformed file. */
export function decodeNaturalEarthSet(json: unknown): NaturalEarthSet {
  if (!isEncodedSet(json)) throw new Error('Natural Earth data is not in the expected format')
  return {
    land: decodeRings(base64ToInt16(json.land), json.scale, true),
    borders: decodeRings(base64ToInt16(json.bor), json.scale, false),
  }
}

async function fetchSet(url: string): Promise<NaturalEarthSet> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Natural Earth data failed to load (${response.status})`)
  return decodeNaturalEarthSet(await response.json())
}

// One download per page load, shared by every map and globe instance (a
// remount after navigating away and back reuses the decoded rings).
let globalSetPromise: Promise<NaturalEarthSet> | null = null
let europeSetPromise: Promise<NaturalEarthSet> | null = null

/** The 50 m world set. A failed load is forgotten so the next mount retries. */
export function loadGlobalSet(): Promise<NaturalEarthSet> {
  globalSetPromise ??= fetchSet(naturalEarthGlobalUrl).catch((error: unknown) => {
    globalSetPromise = null
    throw error
  })
  return globalSetPromise
}

/** The 10 m Europe set. A failed load is forgotten so the next use retries. */
export function loadEuropeSet(): Promise<NaturalEarthSet> {
  europeSetPromise ??= fetchSet(naturalEarthEuropeUrl).catch((error: unknown) => {
    europeSetPromise = null
    throw error
  })
  return europeSetPromise
}

/** A ring unwrapped across the date line, and the longitudes it spans. */
export interface UnwrappedRing {
  /** Flat `[lon, lat, …]`; longitudes may run past ±180. */
  coordinates: number[]
  minLon: number
  maxLon: number
}

/**
 * Unwraps a land ring so it doesn't jump across the date line.
 *
 * A ring that crosses ±180 would otherwise fill a band right round a flat map;
 * unwrapped, its longitudes run past ±180 instead, and the caller draws it
 * again shifted by ±360° so the overhanging part lands on the map. A ring that
 * circles a pole (Antarctica) is closed through that pole.
 */
export function unwrapRing(ring: Ring): UnwrappedRing {
  const coordinates: number[] = [ring[0]!, ring[1]!]
  let offset = 0
  for (let index = 2; index < ring.length; index += 2) {
    let lon = ring[index]! + offset
    const step = lon - coordinates[coordinates.length - 2]!
    if (step > 180) {
      offset -= 360
      lon -= 360
    } else if (step < -180) {
      offset += 360
      lon += 360
    }
    coordinates.push(lon, ring[index + 1]!)
  }
  const span = coordinates[coordinates.length - 2]! - coordinates[0]!
  if (Math.abs(span) > 300) {
    const pole = coordinates[coordinates.length - 1]! < 0 ? -90 : 90
    coordinates.push(coordinates[coordinates.length - 2]!, pole, coordinates[0]!, pole)
  }
  let minLon = Infinity
  let maxLon = -Infinity
  for (let index = 0; index < coordinates.length; index += 2) {
    minLon = Math.min(minLon, coordinates[index]!)
    maxLon = Math.max(maxLon, coordinates[index]!)
  }
  return { coordinates, minLon, maxLon }
}

/**
 * The longitude shifts (0 and ±360°) at which a span of `minLon..maxLon`
 * overlaps the -180..180 world, so an unwrapped ring is drawn wherever part of
 * it falls on the map.
 */
export function worldShiftsFor(minLon: number, maxLon: number): number[] {
  return [0, 360, -360].filter((shift) => maxLon + shift >= -180 && minLon + shift <= 180)
}
